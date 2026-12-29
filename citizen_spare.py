"""Spare minds: other AI services (Claude, then free ones) that answer when the usual one has reached its limit for now.

Each is used only when its key is set (as an environment variable, or in a local file ending in .key, which git ignores)
and only for people's questions, so background life never spends it. A service that says "slow down" is left alone for a while.
"""
import json
import os
import pathlib
import threading
import time
import urllib.error
import urllib.request
from collections import deque

HERE = pathlib.Path(__file__).parent
# (environment variable, local key file, address, models in order, how much to reason)
SERVICES = (
    ("GEMINI_API_KEY", "gemini.key", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
     ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"), "low"),
    ("OPENROUTER_API_KEY", "openrouter.key", "https://openrouter.ai/api/v1/chat/completions",
     ("google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free", "openrouter/free"), None),
)
CLAUDE = "claude-haiku-5-5"  # paid, but the least costly Claude: about 0.05 US cents an answer
CLAUDE_PER_DAY = 500  # the site is public, so its owner's money is protected: roughly 25 US cents a day at most
TIME = 14.0  # seconds a person is kept waiting at most
_rest: dict[str, float] = {}  # model -> when it may be asked again
_claude_used: deque = deque()
_lock = threading.Lock()


def key(name: str, file: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        try:
            value = (HERE / file).read_text(encoding="utf-8").strip()
        except (OSError, UnicodeDecodeError):
            pass
    return value if value.isascii() and value.isprintable() and " " not in value else ""


def _post(url: str, secret: str, body: dict, timeout: float) -> str:
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), method="POST", headers={
        "Content-Type": "application/json", "Authorization": f"Bearer {secret}", "User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.loads(resp.read(400_000).decode("utf-8"))
    return str(data["choices"][0]["message"].get("content") or "").strip()


def _post_claude(secret: str, body: dict, timeout: float) -> dict:
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode("utf-8"), method="POST", headers={
        "Content-Type": "application/json", "x-api-key": secret, "anthropic-version": "2026-10-21"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read(400_000).decode("utf-8"))


def ask_claude(system: str, user: str) -> str | None:
    secret, now = key("ANTHROPIC_API_KEY", "claude.key"), time.time()
    if not secret or _rest.get(CLAUDE, 0) > now:
        return None
    with _lock:
        while _claude_used and _claude_used[0] < now - 86_400:
            _claude_used.popleft()
        if len(_claude_used) >= CLAUDE_PER_DAY:
            return None
        _claude_used.append(now)
    try:
        data = _post_claude(secret, {"model": CLAUDE, "max_tokens": 900, "thinking": {"type": "disabled"}, "system": system, "messages": [{"role": "user", "content": user}]}, 9.0)
        if data.get("stop_reason") == "refusal":
            return None
        return "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text").strip() or None
    except urllib.error.HTTPError as err:  # 429 and 529 pass quickly; a wrong key or no credit does not
        _rest[CLAUDE] = time.time() + (60 if err.code in (429, 500, 529) else 600)
    except Exception:
        pass
    return None


def ask(system: str, user: str) -> str | None:
    until = time.time() + TIME
    words = ask_claude(system, user)
    if words:
        return words
    for name, file, url, models, effort in SERVICES:
        secret = key(name, file)
        if not secret:
            continue
        for model in models:
            if _rest.get(model, 0) > time.time():
                continue
            body = {"model": model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}], "temperature": 0.85, "max_tokens": 1500}
            full = {**body, "response_format": {"type": "json_object"}, **({"reasoning_effort": effort} if effort else {})}
            for attempt in (full, body):  # a model that does not know the extra settings is asked again without them
                left = until - time.time()
                if left < 1.5:
                    return None
                try:
                    words = _post(url, secret, attempt, min(9.0, left))
                    if words:
                        return words
                    break
                except urllib.error.HTTPError as err:
                    if err.code == 400 and attempt is full:
                        continue
                    try:
                        wait = float(err.headers.get("retry-after") or 60)
                    except (TypeError, ValueError):
                        wait = 60.0
                    _rest[model] = time.time() + (min(max(wait, 5.0), 3600.0) if err.code == 429 else 600)
                    break
                except Exception:  # no connection, too slow or not JSON: the next one may do better
                    break
    return None


def behind(ask_model):
    """The usual AI first; a spare one when it has nothing to say to a person."""
    if getattr(ask_model, "has_spare", False):
        return ask_model

    def both(system, user, mode="reply"):
        return ask_model(system, user, mode) or (ask(system, user) if mode == "reply" else None)
    both.has_spare = True
    return both
