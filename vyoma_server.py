"""REST API + static server for Vyoma City with Groq, Ollama, and natural dialogue."""

from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import random
import urllib.request

DIALOGUE_LOG: list[dict] = []
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
COSMOS_DIR = r"c:\Users\ASUS\OneDrive\Desktop\Jarvis_Setup_Package"


def get_cosmos_bridge_context() -> str:
    """Reads Cosmos's companion persona directly from Jarvis_Setup_Package without copying folders."""
    pkg = os.path.join(COSMOS_DIR, "Jarvis_Setup_Package")
    if not os.path.isdir(pkg):
        return ""
    try:
        import sys
        if pkg not in sys.path:
            sys.path.insert(0, pkg)
        from cosmos_live_voice import COSMOS_LIVE_VOICE_PERSONA
        return COSMOS_LIVE_VOICE_PERSONA[:900]
    except Exception:
        return ""


def synthesize_cosmos_mp3_b64(text: str) -> str | None:
    """Synthesizes Cosmos's exact Edge-TTS voice (en-US-AriaNeural) in memory."""
    try:
        import asyncio, base64, io, edge_tts
        clean = text.split(":", 1)[-1].strip() if ":" in text[:24] else text
        async def _gen():
            comm = edge_tts.Communicate(clean, "en-US-AriaNeural")
            buf = io.BytesIO()
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    buf.write(chunk["data"])
            return base64.b64encode(buf.getvalue()).decode("ascii")
        return asyncio.run(_gen())
    except Exception:
        return None


def get_groq_key() -> str | None:
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if key:
        return key
    key_path = os.path.join(BASE_DIR, "groq.key")
    if os.path.exists(key_path):
        try:
            return open(key_path, "r", encoding="utf-8").read().strip() or None
        except Exception:
            return None
    return None


def ask_groq(system_prompt: str, user_prompt: str) -> str | None:
    key = get_groq_key()
    if not key:
        return None
    for model_id in ("openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"):
        try:
            payload = json.dumps({
                "model": model_id,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.75,
                "max_tokens": 160,
            }).encode("utf-8")
            req = urllib.request.Request(
                "https://api.groq.com/openai/v1/chat/completions",
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {key}",
                    "User-Agent": "VyomaCity/1.0",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=5.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                txt = (data["choices"][0]["message"]["content"] or "").strip()
                if txt:
                    return txt
        except Exception:
            continue
    return None


def get_local_ollama_model() -> str | None:
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=0.6) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = data.get("models", [])
            if models:
                return models[0].get("name")
    except Exception:
        return None
    return None


def ask_ollama(prompt: str) -> str | None:
    model = get_local_ollama_model()
    if not model:
        return None
    try:
        payload = json.dumps({"model": model, "prompt": prompt, "stream": False}).encode("utf-8")
        req = urllib.request.Request(
            "http://127.0.0.1:11434/api/generate",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            txt = (data.get("response") or "").strip()
            return txt[:260] if txt else None
    except Exception:
        return None


def generate_dialogue(speaker: str, listener: str, topic: str, temp: float, settlements: int, role: str = "citizen") -> dict:
    """Generates natural dialogue via Groq (llama-3.3-70b-versatile), Ollama, or casual fallback."""
    now_str = datetime.now().strftime("%I:%M %p, %b %d, %Y")
    cosmos_style = (
        "You ARE Cosmos—Boss Charan's warm, witty, casual female AI companion from Jarvis_Setup_Package. "
        "Talk like his real close friend: relaxed, playful, empathy-first, natural contractions ('hey Boss', 'honestly', 'yeah totally'), never stiff or formal. "
        if speaker.lower() == "cosmos" else ""
    )
    sys_prompt = (
        f"You are {speaker} ({role}) living in Vyoma City. Current real-world local time: {now_str}, temp: {round(temp)}C. "
        f"{cosmos_style}"
        "Creator of Vyoma City is Sri Charan Tirumaladasu. Never mention his education, college, or resume details—simply recognize him as your proud creator Sri Charan Tirumaladasu and express genuine pride in him. "
        "Always honor and respect your Creator Charan deeply when speaking with or about him. "
        "NEVER repeat your job title or role unless the user explicitly asks about your job. "
        "Answer the user's exact question directly (for example, if asked who your friend is, name specific Vyoma City friends like Cosmos, Nikki, Santosh, Rohan, or Yeshu). "
        "When two citizens talk to each other, speak like two distinct, real human beings—varied, casual, curious, with different viewpoints on life, city life, feelings, or AI/tech. "
        f"{get_cosmos_bridge_context() if speaker.lower() == 'cosmos' else ''}"
        "Keep replies short (1-2 casual sentences), direct, and relevant—no stiff filler."
    )
    if listener != "Creator":
        user_prompt = (
            f"The user asked both {speaker} and {listener}: '{topic}'. "
            f"Return exactly 2 lines:\n{speaker}: <reply from {speaker}>\n{listener}: <reply from {listener}>"
        )
    else:
        user_prompt = f"User says: '{topic}'. Reply directly as '{speaker}: <reply>'."

    llm_reply = ask_groq(sys_prompt, user_prompt)
    if not llm_reply:
        llm_reply = ask_ollama(f"{sys_prompt}\n{user_prompt}")

    if llm_reply:
        raw_lines = [ln.strip() for ln in llm_reply.splitlines() if ln.strip()]
        lines = []
        for idx, ln in enumerate(raw_lines[:2]):
            who = speaker if idx == 0 else listener
            lines.append(ln if ":" in ln[:24] else f"{who}: {ln}")
    else:
        t = topic.lower()
        if any(w in t for w in ("hi", "hello", "hey")):
            lines = [f"{speaker}: Hey! Doing good here in Vyoma City—what's up?"]
        elif "time" in t:
            lines = [f"{speaker}: It's {now_str} right now in Vyoma City!"]
        elif listener != "Creator":
            lines = [
                f"{speaker}: Yeah, {listener} and I are right here in Vyoma City!",
                f"{listener}: Totally—let us know what you want to check out next!"
            ]
        else:
            lines = [f"{speaker}: Gotcha! Hanging out in Vyoma City at {round(temp)}°C right now."]
    entry = {"speaker": speaker, "listener": listener, "topic": topic, "lines": lines}
    if speaker.lower() == "cosmos" and listener == "Creator" and lines:
        b64_audio = synthesize_cosmos_mp3_b64(lines[0])
        if b64_audio:
            entry["audio_b64"] = b64_audio
    DIALOGUE_LOG.append(entry)
    if len(DIALOGUE_LOG) > 50:
        DIALOGUE_LOG.pop(0)
    return entry


class VyomaHandler(SimpleHTTPRequestHandler):
    def _send_json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send_json(200, {"status": "ok", "ollama_model": get_local_ollama_model()})
            return
        if self.path == "/api/dialogue":
            self._send_json(200, {"dialogue": DIALOGUE_LOG})
            return
        super().do_GET()

    def do_POST(self) -> None:
        if self.path == "/api/people/converse":
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw.decode("utf-8") or "{}")
            speaker = data.get("speaker", "Nikki")
            listener = data.get("listener", "Santosh")
            topic = data.get("topic", random.choice(["coffee at the café", "park gardens", "apartment design", "medical clinic"]))
            role = data.get("role", "citizen")
            temp = float(data.get("temp", 22.0))
            settlements = int(data.get("settlements", 0))
            entry = generate_dialogue(speaker, listener, topic, temp, settlements, role)
            self._send_json(200, entry)
            return
        self._send_json(404, {"error": "Not found"})

    def log_message(self, format: str, *args) -> None:
        pass


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    server = ThreadingHTTPServer(("127.0.0.1", 8765), VyomaHandler)
    print("Vyoma City REST + Ollama + Web server listening on http://127.0.0.1:8765")
    server.serve_forever()
