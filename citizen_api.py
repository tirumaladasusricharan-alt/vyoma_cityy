"""The city's API for programs anywhere on the internet: POST /api/mind {"mode": "api", "key": "vyoma_...", "call": "/citizens"}.

Keys are signed by this server, so none has to be stored. They open only the reading services below: never files, settings, or a key to another company.
"""
import hashlib
import hmac
import os
import re
import secrets
import threading
import time
from collections import OrderedDict, deque

_base = os.environ.get("VYOMA_API_SECRET", "").strip() or os.environ.get("GROQ_API_KEY", "").strip()
# A one-way mix, so a city key says nothing about what it was signed with. Without either setting, keys last until the server restarts.
_SECRET = hmac.new(_base.encode(), b"vyoma city api keys v1", hashlib.sha256).digest() if _base else secrets.token_bytes(32)
_KEY = re.compile(r"vyoma_([0-9a-f]{12})([0-9a-f]{20})")
PER_MINUTE, ASKS_A_DAY, ALL_ASKS_A_DAY = 30, 40, 200
_lock = threading.Lock()
_calls: "OrderedDict[str, deque]" = OrderedDict()
_asks: "OrderedDict[str, list]" = OrderedDict()
SERVICES = {"/citizens": "everyone who lives here", "/citizens/{name}": "one citizen", "/ask": "ask a citizen: add \"who\" and \"text\""}


def _sign(part: str) -> str:
    return hmac.new(_SECRET, part.encode(), hashlib.sha256).hexdigest()[:20]


def new_key() -> str:
    part = secrets.token_hex(6)
    return f"vyoma_{part}{_sign(part)}"


def valid(key) -> bool:
    found = _KEY.fullmatch(key) if isinstance(key, str) else None
    return bool(found) and hmac.compare_digest(_sign(found[1]), found[2])


def _busy(key: str, asking: bool) -> str:
    now, day = time.time(), int(time.time() // 86400)
    with _lock:
        last = _calls.setdefault(key, deque())
        _calls.move_to_end(key)
        while last and now - last[0] > 60:
            last.popleft()
        if len(last) >= PER_MINUTE:
            return "too many calls, wait a minute"
        last.append(now)
        if asking:
            for who, most in ((key, ASKS_A_DAY), ("", ALL_ASKS_A_DAY)):
                if _asks.get(who, [day, 0])[0] == day and _asks.get(who, [day, 0])[1] >= most:
                    return "no more questions today"
            for who in (key, ""):
                used = _asks.get(who, [day, 0])
                _asks[who] = [day, used[1] + 1 if used[0] == day else 1]
                _asks.move_to_end(who)
        while len(_calls) > 4000:
            _calls.popitem(last=False)
        while len(_asks) > 4000:
            _asks.popitem(last=False)
    return ""


def handle(payload: dict, citizens: dict, interests: dict, ask) -> dict:
    """Answer one call. ask(who, text) returns what the citizen says."""
    def no(status: int, error: str) -> dict:
        return {"status": status, "error": error, "services": SERVICES}
    key, call = payload.get("key"), payload.get("call")
    if not valid(key):
        return no(401, "this key does not open the city; ask a citizen to make you one")
    if not isinstance(call, str) or len(call) > 80:
        return no(400, "which service?")
    call = call.rstrip("/") or "/"
    wait = _busy(key, call == "/ask")
    if wait:
        return no(429, wait)
    about = lambda n: {"name": n, "work": citizens[n][0], "mood": citizens[n][1], "trait": citizens[n][2]}
    if call == "/":
        return {"status": 200, "data": SERVICES}
    if call == "/citizens":
        return {"status": 200, "data": [about(n) for n in citizens]}
    if call.startswith("/citizens/"):
        name = call[10:].title()
        return {"status": 200, "data": {**about(name), "likes_to_read_about": interests[name].split("|")}} if name in citizens else no(404, "nobody here has that name")
    if call == "/ask":
        who, text = str(payload.get("who", "")).title(), payload.get("text")
        if who not in citizens:
            return no(404, "nobody here has that name")
        if not isinstance(text, str) or not text.strip():
            return no(400, "what do you want to ask? add \"text\"")
        said = ask(who, text)
        return {"status": 200, "data": {"who": who, "says": said}} if said else no(503, "the citizen is busy, try again soon")
    return no(404, "there is no such service")
