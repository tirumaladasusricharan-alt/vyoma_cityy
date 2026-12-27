"""The citizens' own language models, trained here on the server and never on a visitor's computer.

A model reads the last letters and learns to tell the next one: letters -> small vectors -> one layer of neurons -> a chance for each letter.
Lessons are short, one at a time, so the city stays quick. Nothing a visitor says is ever learned from: only lessons.txt, the citizens' own
stories and what they read on Wikipedia. models.npz holds the starting point; what is learned after that lasts until the server restarts.

    python citizen_lm.py 60      trains everyone for so many seconds in all, lets a maker who has passed its goal build the next model, and writes models.npz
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
SIZE = {"Mini": (8, 64), "Max": (16, 256)}  # letters read, neurons
TOP, KEEP_LATER = 384, 8
HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(HERE, "models.npz")
_lock = threading.Lock()
_nets: dict = {}
_info: dict = {}
_born: dict = {}  # name: the day it was built, as a number
_facts: deque = deque(maxlen=300)
_state = {"loaded": False, "last": 0.0, "flat": 0}
_WHO = "Ka Ri Vi So Ma Zi Ta Lo Ye Ni Du Ro Sha Be Ju Mi".split()
_WHAT = "ra xi no vel mo zen li tron sha bit ren va qo dan pi lux".split()


def generations(first: dict, more: int) -> list:
    """The whole family, so many after the grandchildren: [name, maker, generation, goal]. The goal is the exam mark, in percent, that the maker must reach
    before it may build this one: nobody arrives by the calendar. first: {name: (maker, goal)} of the children and grandchildren."""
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
    return np.array([SIGNS.index(c) for c in " ".join(lines)], dtype=np.int64)


def _fresh(ctx: int, hid: int) -> dict:
    r = np.random.default_rng()
    n = ctx * D
    p = [r.normal(0, .2, (V, D)), r.normal(0, 1 / np.sqrt(n), (hid, n)), np.zeros(hid), r.normal(0, .3 / np.sqrt(hid), (V, hid)), np.zeros(V)]
    return {"ctx": ctx, "hid": hid, "steps": 0, "p": [a.astype(np.float32) for a in p]}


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
    s = np.concatenate([np.full(ctx, 26), s])
    return np.lib.stride_tricks.sliding_window_view(s, ctx + 1)


def _exam(m: dict, w) -> tuple:
    w = w[:: max(1, len(w) // 1500)]
    o = _chances(m, w[:, :-1])[2]
    y = w[:, -1]
    return float(-np.log(o[np.arange(len(y)), y] + 1e-9).mean()), float((o.argmax(1) == y).mean())


def _practise(m: dict, w, seconds: float) -> None:
    r, end = np.random.default_rng(), time.time() + seconds
    if "m" not in m:
        m["m"], m["v"], m["t"] = [np.zeros_like(a) for a in m["p"]], [np.zeros_like(a) for a in m["p"]], 0
    while time.time() < end:
        b = w[r.integers(0, len(w), 64)]
        x, y = b[:, :-1], b[:, -1]
        e, h, o = _chances(m, x)
        o[np.arange(64), y] -= 1
        o /= 64
        back = (o @ m["p"][3]) * (1 - h * h)
        gE = np.zeros_like(m["p"][0])
        np.add.at(gE, x.ravel(), (back @ m["p"][1]).reshape(-1, D))
        m["t"] += 1
        m["steps"] += 1
        rate = .004 if m["steps"] < 3000 else .0015 if m["steps"] < 15000 else .0005
        for i, g in enumerate((gE, back.T @ e, back.sum(0), o.T @ h, o.sum(0))):
            g = g + 1e-5 * m["p"][i]
            m["m"][i] = .9 * m["m"][i] + .1 * g
            m["v"][i] = .999 * m["v"][i] + .001 * g * g
            m["p"][i] -= (rate * (m["m"][i] / (1 - .9 ** m["t"])) / (np.sqrt(m["v"][i] / (1 - .999 ** m["t"])) + 1e-8)).astype(np.float32)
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
                        _nets[name] = {"ctx": ctx, "hid": hid, "steps": steps, "p": p}
    except (OSError, ValueError, KeyError):
        pass


def _save() -> None:
    out = {"born/names": np.array(list(_born), dtype="U24"), "born/days": np.array(list(_born.values()), dtype=np.int64)}
    for name, m in _nets.items():
        top = [float(np.abs(a).max()) or 1.0 for a in m["p"]]
        out[f"{name}/size"], out[f"{name}/top"] = np.array([m["ctx"], m["hid"], m["steps"]]), np.array(top)
        for i, a in enumerate(m["p"]):
            out[f"{name}/{i}"] = np.round(a / top[i] * 32767).astype(np.int16)
    np.savez_compressed(FILE, **out)


def hear(fact: str) -> None:
    """Something good a citizen read on Wikipedia: the models may learn from it too."""
    if fact and fact not in _facts:
        _facts.append(fact[:600])


def _book(citizens: dict, lives: dict) -> tuple:
    lines = [f"{n} is the {c[0]} of vyoma city and {c[2]}." for n, c in citizens.items()] + [f"{n} {t}" for n, v in lives.items() for t in v[0].split(", ") if len(t) > 12]
    try:
        with open(os.path.join(HERE, "lessons.txt"), encoding="utf-8") as f:
            lines += [t for line in f if not line.startswith("#") for t in re.split(r"(?<=\.) ", line)]
    except OSError:
        pass
    lines += [t for f in _facts for t in re.split(r"(?<=\.) ", f)]
    learn, test = [], []
    for t in dict.fromkeys(map(_clean, lines)):
        if len(t) > 11:  # every tenth sentence is kept for the exam, always the same ones, and never learned from
            (test if sum(ord(c) * (i + 1) for i, c in enumerate(t)) % 10 == 0 else learn).append(t)
    return _codes(learn), _codes(test)


def _net(name: str, tree: dict) -> dict:
    """A model, or a new one: it begins as a copy of its maker, a little bigger."""
    if name not in _nets:
        if name in SIZE:
            _nets[name] = _fresh(*SIZE[name])
        else:
            maker = _net(tree[name][1], tree)
            _nets[name] = _wider(maker, min(TOP, round(maker["hid"] * 1.08)))
    return _nets[name]


def _lesson(name: str, tree: dict, book: tuple, seconds: float) -> dict:
    m = _net(name, tree)
    learn, test = (_windows(s, m["ctx"]) for s in book)
    before, was = _exam(m, test), [a.copy() for a in m["p"]]
    _practise(m, learn, seconds)
    after, grew = _exam(m, test), False
    if m["steps"] > 3000 and after[0] > before[0] * 1.004:  # learned by heart instead of understood: undo
        m["p"], after = was, before
        for k in ("m", "v", "t"):
            m.pop(k, None)
    if name == "Max":
        _state["flat"] = _state["flat"] + 1 if before[0] - after[0] < .001 and m["steps"] > 20000 else 0
        if _state["flat"] >= 30 and m["hid"] < TOP:
            _nets[name], _state["flat"], grew = _wider(m, min(TOP, m["hid"] + 32)), 0, True
            m = _nets[name]
    common = int(np.bincount(book[0], minlength=V).argmax())
    old = _info.get(name, {})
    _info[name] = {"numbers": sum(a.size for a in m["p"]), "right": round(after[1], 4), "blind": round(float((book[1] == common).mean()), 3), "steps": m["steps"],
                   "path": (old.get("path", []) + [round(after[1], 3)])[-24:], "sample": _write(m, f"{name} is")}
    return {"name": name, "grew": grew, "before": before[1]}


def answer(want, first: dict, citizens: dict, lives: dict) -> dict:
    """The family and its results, after one short lesson when it is time for one. want: a name, or None for whoever has practised least."""
    if np is None:
        return {"models": {}, "family": [], "next": None, "taught": None}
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

    def school(names: list, secs: float) -> None:
        for name_ in names:
            for _ in range(5):
                _lesson(name_, tree_, book_, secs / 5 * (.75 if name_ == "Max" else .25 / (len(names) - 1) if "Max" in names else 1 / len(names)))
            print(name_, {k: v for k, v in _info[name_].items() if k != "path"}, flush=True)

    school([*SIZE, *(t[0] for t in kin)], seconds)
    if _info[coming_[1]]["right"] * 100 >= coming_[3] and today - max(_born.values(), default=0) >= 2:  # good enough to teach, and the last one has had time to settle in
        _born[coming_[0]] = today
        school([coming_[0]], seconds / 4)
        print(coming_[1], "has built", coming_[0])
    else:
        print("next:", coming_)
    _save()
