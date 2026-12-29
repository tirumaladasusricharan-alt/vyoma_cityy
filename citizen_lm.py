"""The citizens' own language models, trained here on the server and never on a visitor's computer.

A model reads the last letters and learns to tell the next one: letters -> small vectors -> one layer of neurons -> a chance for each letter.
Lessons are short, one at a time, so the city stays quick. Nothing a visitor says is ever learned from: only lessons.txt, the citizens' own
stories and what they read on Wikipedia. models.npz holds the starting point; what is learned after that lasts until the server restarts.

    python citizen_lm.py 60      trains everyone for at most so many seconds, Max first; once all are fully trained the next model is built; writes models.npz
"""
import os
import re
import threading
import time
import unicodedata
from collections import deque

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
try:
    import numpy as np
except ImportError:  # the city works without its own models
    np = None

SIGNS = "abcdefghijklmnopqrstuvwxyz .,'-"
V, D = len(SIGNS), 16
SIZE = {"Mini": (12, 192), "Max": (24, 512)}  # letters read, neurons
TOP, KEEP_LATER = 768, 8  # nobody grows bigger than this
PASSES, PATIENCE = 6, 1.5  # a full course: the whole book so many times, and then so many times more without getting any better
HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(HERE, "models.npz")
_lock = threading.Lock()
_nets: dict = {}
_info: dict = {}
_born: dict = {}  # name: the day it was built, as a number
_facts: deque = deque(maxlen=300)
_text: dict = {}
_state = {"loaded": False, "last": 0.0}
# Sanskrit names: a root and an ending, the first eight endings for women and the last eight for men (Vedika, Devendra, Padmavati, Jayanand…)
_WHO = "Ved Dev Sur Gyan Raj Jay Nil Chandr Padm Som Dharm Kamal Ratn Sury Amar Shil".split()
_WHAT = "ika avati ini alata ashri asundari amala alekha endra esh anand adhar ajit aditya avarman akirti".split()


def generations(first: dict, more: int) -> list:
    """The whole family, so many after the grandchildren: [name, maker, generation, order]. Nobody arrives by the calendar: a maker has to be 100% trained before it may build.
    The last number only keeps the order. first: {name: (maker, goal)} of the children and grandchildren."""
    tree = [[n, maker, 1 if maker in SIZE else 2, goal] for n, (maker, goal) in first.items()]
    k = 0
    while k < more:  # one from each of the four lines, for ever, and each generation has to be a little better
        gen = 3 + k // 4
        n, turn = k * 37 % 256, k // 256
        tree.append([_WHO[n >> 4] + _WHAT[n & 15] + (f" {turn + 1}" if turn else ""), tree[-4][0], gen, round(tree[-4][3] + .25, 2)])
        k += 1
    return tree


def family(first: dict) -> tuple:
    """Who has been built so far, and who comes next."""
    with _lock:
        if not _state["loaded"]:
            _load()
    tree = generations(first, max(8, len(_born) + 8))
    here = [t for t in tree if t[0] in _born]
    return here, next(t for t in tree if t[0] not in _born and (t[1] in SIZE or t[1] in _born))


def born(first: dict) -> set:
    return set() if np is None else {t[0] for t in family(first)[0]}


def _clean(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower().replace("’", "'"))
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z.,' -]+", " ", text)).strip()


def _codes(lines: list):
    return np.array([SIGNS.index(c) for c in " ".join(lines)], dtype=np.uint8)


def _fresh(ctx: int, hid: int) -> dict:
    r = np.random.default_rng()
    n = ctx * D
    p = [r.normal(0, .2, (V, D)), r.normal(0, 1 / np.sqrt(n), (hid, n)), np.zeros(hid), r.normal(0, .3 / np.sqrt(hid), (V, hid)), np.zeros(V)]
    return {"ctx": ctx, "hid": hid, "steps": 0, "done": 0, "since": 0, "best": 99.0, "ready": 0, "p": [a.astype(np.float32) for a in p]}


def _wider(m: dict, hid: int) -> dict:
    """More neurons: what was learned stays, the new ones start almost silent."""
    n, old = _fresh(m["ctx"], hid), m["hid"]
    n["p"][0], n["p"][4], n["steps"] = m["p"][0].copy(), m["p"][4].copy(), m["steps"]
    n["p"][1][:old], n["p"][2][:old] = m["p"][1], m["p"][2]
    n["p"][3] *= .05
    n["p"][3][:, :old] = m["p"][3]
    return n


def _chances(m: dict, x):
    E, W, b, U, c = m["p"]
    e = E[x].reshape(len(x), -1)
    h = np.tanh(e @ W.T + b)
    o = h @ U.T + c
    o = np.exp(o - o.max(1, keepdims=True))
    return e, h, o / o.sum(1, keepdims=True)


def _windows(s, ctx: int):
    s = np.concatenate([np.full(ctx, 26, np.uint8), s])
    return np.lib.stride_tricks.sliding_window_view(s, ctx + 1)


def _exam(m: dict, w) -> tuple:
    w = w[:: max(1, len(w) // 1500)]
    o = _chances(m, w[:, :-1])[2]
    y = w[:, -1]
    return float(-np.log(o[np.arange(len(y)), y] + 1e-9).mean()), float((o.argmax(1) == y).mean())


def trained(m: dict, letters: int) -> int:
    """How far a model is through its course, in percent. 100 means: it has read the whole book PASSES times and reading on no longer makes it better.
    It has then learned all it can hold. Only then may it build a model itself, and its children have the same rule."""
    if m["ready"]:
        return 100
    book = max(1, letters / 64)
    return min(99, int(80 * min(1, m["done"] / book / PASSES) + 20 * min(1, m["since"] / book / PATIENCE)))


def _practise(m: dict, s, seconds: float, teacher: dict | None = None, many: int = 64) -> None:
    """Guess the next letter, and move every number a little when it was wrong. With a teacher the answer is half the true letter and half what
    the teacher would have said, with all its doubts: that is how a big model hands its knowledge to a small one."""
    r, end, ctx = np.random.default_rng(), time.time() + seconds, m["ctx"]
    w = _windows(s, max(ctx, teacher["ctx"] if teacher else 0))
    all_, room = np.arange(many), [np.empty_like(a) for a in m["p"]]
    if "m" not in m:
        m["m"], m["v"], m["t"] = [np.zeros_like(a) for a in m["p"]], [np.zeros_like(a) for a in m["p"]], 0
    while time.time() < end:
        b = w[r.integers(0, len(w), many)]
        x, y = b[:, -1 - ctx:-1], b[:, -1]
        e, h, o = _chances(m, x)
        if teacher:
            o -= .5 * _chances(teacher, b[:, -1 - teacher["ctx"]:-1])[2]
        o[all_, y] -= .5 if teacher else 1
        o /= many
        back = (o @ m["p"][3]) * (1 - h * h)
        gE = np.zeros_like(m["p"][0])
        np.add.at(gE, x.ravel(), (back @ m["p"][1]).reshape(-1, D))
        m["t"] += 1
        m["steps"] += 1
        m["done"] += many // 64
        m["since"] += many // 64
        rate = (max(.0001, .003 / (1 + (m["done"] / 9000) ** 1.3)) if not m["ready"] else .0001) * (many / 64) ** .5
        for i, g in enumerate((gE, back.T @ e, back.sum(0), o.T @ h, o.sum(0))):
            one, two, t = m["m"][i], m["v"][i], room[i]  # all in place: making new arrays each time took longer than the learning
            g += 1e-12  # numbers too tiny for the processor make it fifty times slower
            one *= .9
            one += np.multiply(g, .1, out=t)
            two *= .999
            two += np.multiply(np.multiply(g, g, out=t), .001, out=t)
            np.sqrt(two, out=t)
            t += 1e-8
            np.divide(one, t, out=t)
            t *= rate * (1 - .999 ** m["t"]) ** .5 / (1 - .9 ** m["t"])
            m["p"][i] *= 1 - rate * .01  # numbers that are not needed fade
            m["p"][i] -= t
        time.sleep(0)  # let the city's other work through


def _write(m: dict, start: str, n: int = 90) -> str:
    s = [SIGNS.index(c) for c in _clean(start) + " "]
    r = np.random.default_rng()
    for i in range(n):
        x = np.array([([26] * m["ctx"] + s)[-m["ctx"]:]])
        o = _chances(m, x)[2][0] ** 1.8
        s.append(int(r.choice(V, p=o / o.sum())))
        if i > n * .6 and SIGNS[s[-1]] == ".":
            break
    return "".join(SIGNS[k] for k in s)


def _load() -> None:
    _state["loaded"] = True
    try:
        with np.load(FILE, allow_pickle=False) as f:
            if "born/names" in f.files:
                _born.update(zip((str(n) for n in f["born/names"]), (int(d) for d in f["born/days"])))
            for key in f.files:
                if key.endswith("/0"):
                    name = key[:-2]
                    ctx, hid, steps = (int(v) for v in f[f"{name}/size"])
                    p = [f[f"{name}/{i}"].astype(np.float32) * float(f[f"{name}/top"][i]) / 32767 for i in range(5)]
                    if p[1].shape == (hid, ctx * D) and p[3].shape == (V, hid):
                        done, since, ready = (int(v) for v in f[f"{name}/course"])
                        _nets[name] = {"ctx": ctx, "hid": hid, "steps": steps, "done": done, "since": since, "best": float(f[f"{name}/best"]), "ready": ready, "p": p}
    except (OSError, ValueError, KeyError):
        pass


def _save() -> None:
    out = {"born/names": np.array(list(_born), dtype="U24"), "born/days": np.array(list(_born.values()), dtype=np.int64)}
    for name, m in _nets.items():
        top = [float(np.abs(a).max()) or 1.0 for a in m["p"]]
        out[f"{name}/size"], out[f"{name}/top"] = np.array([m["ctx"], m["hid"], m["steps"]]), np.array(top)
        out[f"{name}/course"], out[f"{name}/best"] = np.array([m["done"], m["since"], m["ready"]]), np.array(m["best"])
        for i, a in enumerate(m["p"]):
            out[f"{name}/{i}"] = np.round(a / top[i] * 32767).astype(np.int16)
    np.savez_compressed(FILE, **out)


def hear(fact: str) -> None:
    """Something good a citizen read on Wikipedia: the models may learn from it too."""
    if fact and fact not in _facts and not re.search(r"\S+@\S+|\d[\d\s-]{7,}\d", fact):
        _facts.append(fact[:600])


def _split(lines: list) -> tuple:
    """Three parts: to learn from, to check on the way whether it still helps, and the exam, which no model has ever seen."""
    parts = [], [], []
    for t in dict.fromkeys(map(_clean, lines)):
        if len(t) > 11:  # always the same sentences go to the same part
            parts[{0: 2, 1: 1}.get(sum(ord(c) * (i + 1) for i, c in enumerate(t)) % 10, 0)].append(t)
    return tuple(map(_codes, parts))


def _book(citizens: dict, lives: dict) -> tuple:
    if "main" not in _text:
        _text["main"] = _split(_pages(citizens, lives))
    if not _facts:
        return _text["main"]
    return np.concatenate([_text["main"][0], _split([t for f in list(_facts) for t in re.split(r"(?<=\.) ", f)])[0]]), *_text["main"][1:]


def _pages(citizens: dict, lives: dict) -> list:
    lines = [f"{n} is the {c[0]} of vyoma city and {c[2]}." for n, c in citizens.items()] + [f"{n} {t}" for n, v in lives.items() for t in v[0].split(", ") if len(t) > 12]
    try:
        with open(os.path.join(HERE, "lessons.txt"), encoding="utf-8") as f:
            lines += [t for line in f if not line.startswith("#") for t in re.split(r"(?<=\.) ", line)]
    except OSError:
        pass
    return lines


def _net(name: str, tree: dict) -> dict:
    """A model, or a new one: it begins as a copy of its maker, a little bigger."""
    if name not in _nets:
        if name in SIZE:
            _nets[name] = _fresh(*SIZE[name])
        else:
            maker = _net(tree[name][1], tree)
            _nets[name] = _wider(maker, min(TOP, round(maker["hid"] * 1.08)))
    return _nets[name]


def _lesson(name: str, tree: dict, book: tuple, seconds: float, many: int = 64) -> dict:
    m = _net(name, tree)
    learn, check, test = book
    last, was = _exam(m, _windows(check, m["ctx"])), [a.copy() for a in m["p"]]
    master = _nets.get("Max" if name == "Mini" else tree[name][1] if name in tree else "")  # Max teaches Mini, and everyone else is taught by whoever built them
    _practise(m, learn, seconds, master if master and master["ready"] and not m["ready"] else None, many)
    now = _exam(m, _windows(check, m["ctx"]))
    if m["done"] > 3000 and now[0] > last[0] * 1.004:  # learned by heart instead of understood: undo
        m["p"] = was
        for k in ("m", "v", "t"):
            m.pop(k, None)
    elif now[0] < m["best"] * .997:
        m["best"], m["since"] = now[0], 0
    m["ready"] = int(m["ready"] or m["done"] >= PASSES * len(learn) / 64 and m["since"] >= PATIENCE * len(learn) / 64)
    right, common = _exam(m, _windows(test, m["ctx"]))[1], int(np.bincount(learn, minlength=V).argmax())
    _info[name] = {"numbers": sum(a.size for a in m["p"]), "right": round(right, 4), "blind": round(float((test == common).mean()), 3), "steps": m["steps"], "trained": trained(m, len(learn)),
                   "path": (_info.get(name, {}).get("path", []) + [round(right, 3)])[-24:], "sample": _write(m, f"{name} is")}
    return {"name": name, "grew": False}


def answer(want, first: dict, citizens: dict, lives: dict) -> dict:
    """The family and its results, after one short lesson when it is time for one. want: a name, or None for whoever has practised least."""
    if np is None:
        return {"models": {}, "family": [], "next": None, "taught": None}
    all_of, coming = family(first)
    today = int(time.time() // 86400)  # the next one arrives here as well, by the same rule: the whole family is fully trained and the last one has lived here for two days
    if coming and _born and today - max(_born.values()) >= 2 and all(_info.get(n, {}).get("trained", 0) >= 100 for n in (*SIZE, *(t[0] for t in all_of))):
        _born[coming[0]] = today
        all_of, coming = family(first)
    tree = {t[0]: t for t in all_of}
    alive = [*SIZE, *tree]
    taught = None
    if _lock.acquire(blocking=False):  # one lesson at a time, for everyone who is visiting
        try:
            if time.time() - _state["last"] > (4 if want in alive else 20):
                _state["last"] = time.time()
                name = want if want in alive else next((n for n in alive if n not in _info), None) or min(alive, key=lambda n: _info[n]["steps"] / (3 if n == "Max" else 1))
                taught = _lesson(name, tree, _book(citizens, lives), .8)
                for gone in [t[0] for t in all_of[8:] if t[0] in _nets][:-KEEP_LATER]:
                    _nets.pop(gone)
        finally:
            _lock.release()
    return {"models": dict(_info), "family": all_of, "next": coming, "taught": taught}


if __name__ == "__main__":
    import sys
    import citizen_mind as mind
    seconds, today = float(sys.argv[1]), int(time.time() // 86400)
    kin, coming_ = family(mind.FAMILY)
    book_, tree_ = _book(mind.CITIZENS, mind.LIVES), {t[0]: t for t in [*kin, coming_]}
    print(len(book_[0]), "letters to learn from,", len(book_[1]), "for the exam", flush=True)

    many = int(os.environ.get("MANY", "256"))

    def school(name_: str) -> bool:
        """Lessons until this one is fully trained, or until the time is up."""
        shown = 0.0
        while not _net(name_, tree_)["ready"] and time.time() < end:
            _lesson(name_, tree_, book_, min(4.0, max(.5, end - time.time())), many)
            if time.time() - shown > 20:
                shown = time.time()
                print(name_, {k: v for k, v in _info[name_].items() if k not in ("path", "sample")}, round(_nets[name_]["best"], 4), flush=True)
                _save()
        if name_ not in _info:
            _lesson(name_, tree_, book_, .5, many)
        print(name_, _info[name_]["trained"], "% trained:", _info[name_]["sample"], flush=True)
        return bool(_nets[name_]["ready"])

    end = time.time() + seconds
    everyone = all([school(n) for n in ("Max", "Mini", *(t[0] for t in kin))])  # Max first, because he teaches Mini
    if everyone and time.time() < end and today - max(_born.values(), default=0) >= 2:  # nobody builds before being fully trained, and the last one has had time to settle in
        _born[coming_[0]] = today
        print(coming_[1], "is fully trained and has built", coming_[0], flush=True)
        school(coming_[0])
    else:
        print("next:", coming_)
    _save()
