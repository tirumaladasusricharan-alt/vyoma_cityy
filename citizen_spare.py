"""Spare minds: other free AI services that answer when the usual one has reached its limit for now.

Each is used only when its key is set (as an environment variable, or in a local file ending in .key, which git ignores)
and only for people's questions, so background life never spends it. A service that says "slow down" is left alone for a while.
"""
import json
import os
import pathlib
import time
import urllib.error
import urllib.request

HERE = pathlib.Path(__file__).parent
# (environment variable, local key file, address, models in order, how much to reason)
SERVICES = (
    ("GEMINI_API_KEY", "gemini.key", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
     ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-flash-latest"), "low"),
    ("OPENROUTER_API_KEY", "openrouter.key", "https://openrouter.ai/api/v1/chat/completions",
     ("google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free", "openrouter/free"), None),
)
TIME = 14.0  # seconds a person is kept waiting at most
_rest: dict[str, float] = {}  # model -> when it may be asked again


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


def ask(system: str, user: str) -> str | None:
    until = time.time() + TIME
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
