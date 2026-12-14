"""REST API + static server for Vyoma City with Groq, Ollama, and natural dialogue."""

from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from collections import deque
import os
import random
import re
import time
import urllib.error
import urllib.request

import citizen_mind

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
            with open(key_path, "r", encoding="utf-8") as f:
                return f.read().strip() or None
        except Exception:
            return None
    return None


# Qwen sounds most like a real person, so it speaks first. When its free quota runs out the others take over,
# and the largest one is kept for people's questions so background life never uses it up.
GROQ_MODELS = {
    "reply": ("qwen/qwen3.8-27b", "openai/gpt-oss-120b", "openai/gpt-oss-20b"),
    "ambient": ("qwen/qwen3.8-27b", "openai/gpt-oss-20b"),
}
_model_rest_until: dict[str, float] = {}
# One thought costs about 2,000 tokens and a model's free day is small. A page left open would spend all of it on
# background life and leave nothing for the person who asks something, so background life may only use part of each model.
AMBIENT_PER_DAY = {"qwen/qwen3.8-27b": 30, "openai/gpt-oss-20b": 60}
_ambient_used: dict[str, deque] = {}


def ambient_may_use(model_id: str) -> bool:
    """Count one background thought against the model's daily share; False when the share is used up."""
    used, now = _ambient_used.setdefault(model_id, deque()), time.time()
    while used and used[0] < now - 86_400:
        used.popleft()
    if len(used) >= AMBIENT_PER_DAY.get(model_id, 0):
        return False
    used.append(now)
    return True


def ask_groq(system_prompt: str, user_prompt: str, group: str = "reply", as_json: bool = False) -> str | None:
    answer = _ask_groq_once(system_prompt, user_prompt, group, as_json)
    if answer or group != "reply" or not get_groq_key():
        return answer
    # every model is busy: when that is only for a few seconds, wait rather than leave the person's question unanswered
    soonest = min(_model_rest_until.get(m, 0) for m in GROQ_MODELS[group]) - time.time()
    if not 0 < soonest <= 11:
        return None
    time.sleep(soonest + 0.1)
    return _ask_groq_once(system_prompt, user_prompt, group, as_json)


def _ask_groq_once(system_prompt: str, user_prompt: str, group: str, as_json: bool) -> str | None:
    key = get_groq_key()
    if not key:
        return None
    deadline = time.time() + 10
    for model_id in GROQ_MODELS[group]:
        left = deadline - time.time()
        if left < 1 or _model_rest_until.get(model_id, 0) > time.time():
            continue
        if group != "reply" and not ambient_may_use(model_id):
            continue
        try:
            body = {
                "model": model_id,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.85,
                "max_tokens": 800 if group == "reply" else 800,
                "reasoning_effort": "low" if "gpt-oss" in model_id else "none",
            }
            if as_json:
                body["response_format"] = {"type": "json_object"}
            req = urllib.request.Request(
                "https://api.groq.com/openai/v1/chat/completions",
                data=json.dumps(body).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {key}",
                    "User-Agent": "VyomaCity/1.0",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=min(9.0, left)) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                txt = (data["choices"][0]["message"].get("content") or "").strip()
                if txt:
                    return txt
        except urllib.error.HTTPError as err:
            if err.code == 429:  # out of quota for now: leave this model alone until the provider says so
                try:
                    wait = float(err.headers.get("retry-after", "20"))
                except (TypeError, ValueError):
                    wait = 20.0
                _model_rest_until[model_id] = time.time() + min(max(wait, 2.0), 3600.0)
            elif err.code in (401, 403, 404):
                _model_rest_until[model_id] = time.time() + 600
        except Exception:
            continue
    return None


_no_ollama_until = 0.0


def get_local_ollama_model() -> str | None:
    global _no_ollama_until
    if time.time() < _no_ollama_until:  # looking for a missing Ollama is slow, so do not look every time
        return None
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=0.6) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = data.get("models", [])
            if models:
                return models[0].get("name")
    except Exception:
        pass
    _no_ollama_until = time.time() + 60
    return None


def ask_ollama(prompt: str, as_json: bool = False) -> str | None:
    model = get_local_ollama_model()
    if not model:
        return None
    try:
        payload = json.dumps({"model": model, "prompt": prompt, "stream": False, **({"format": "json"} if as_json else {})}).encode("utf-8")
        req = urllib.request.Request(
            "http://127.0.0.1:11434/api/generate",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15.0 if as_json else 3.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            txt = (data.get("response") or "").strip()
            return (txt if as_json else txt[:260]) or None
    except Exception:
        return None


CITIZEN_VOICES = {
    "nikki": "Speak with warm café-steam intimacy, roasting-bean warmth, and gentle morning-light metaphors.",
    "santosh": "Speak like an architect who sees poetry in clean lines, load-bearing grace, and sunlit stone.",
    "tanishma": "Speak with wide-eyed, sketchbook wonder—curious, bright, noticing small miracles in the park.",
    "anell": "Speak with steady, grounded calm—like a calm pulse under pressure, watchful and reassuring.",
    "vinita": "Speak with artistic flair—color, texture, movement, and confidence braided into every phrase.",
    "gowthami": "Speak with playful, innocent baby-like wonder, soft giggles, and simple joyful curiosity.",
    "vaishnavi": "Speak with warm hospitality—like someone who keeps every threshold welcoming and every lantern lit.",
    "mitesh": "Speak with earthy, unhurried patience—root, leaf, rain, and quiet seasons.",
    "madhav": "Speak with quick, breathless, joyful energy—like a kid racing sunlight by the fountains.",
    "shreyas": "Speak with serene, meditative stillness—lamp-oil, temple bells, and quiet gratitude.",
    "uma": "Speak with hearth-warmth—golden crust, cardamom air, and comforting generosity.",
    "nimmu": "Speak with earnest, bright-eyed eagerness to help and learn.",
    "bindu": "Speak with compassionate, wise clarity—gentle strength and steady care.",
    "sofie": "Speak with soft, herbalist grace—mint, rain-washed petals, and healing quiet.",
    "charan": "Speak with thoughtful, visionary steadiness—seeing the whole city as one living poem.",
    "aria": "Speak with airy, skyline-dreaming lyricism—avenues, wind corridors, and open horizons.",
    "kiran": "Speak with sun-charged optimism—golden panels, photons, and bright momentum.",
    "leo": "Speak with smooth, rhythmic flow—cadence, motion, and unhurried timing.",
    "maya": "Speak with reflective, storyteller depth—memory, footsteps in stone, and living archives.",
    "dev": "Speak with curious, tinkerer spark—signals, quiet hums, and hidden elegance in code.",
    "tara": "Speak with luminous, glass-and-sky imagery—reflections, clouds, and high-altitude clarity.",
    "zara": "Speak with magnetic, festive warmth—gathering people like lanterns around a plaza.",
    "rohan": "Speak with cool, flowing fluency—fountain arcs, ripples, and silver water.",
    "elena": "Speak with crisp, atmospheric sensitivity—breeze, pressure, and the breath of the sky.",
    "liam": "Speak with musical, acoustic awareness—echoes, chimes, and the silence between notes.",
    "meher": "Speak with star-gazing awe—constellations, velvet night, and orbital hush.",
    "pavan": "Speak with balanced, luminous poise—currents, twilight grids, and steady glow.",
    "vamshi": "Speak with sharp, inventive wit—bridging distant voices like sparks across a wire.",
    "yeshu": "Speak with melodic, soulful rhythm—strings, dusk light, and lingering chords.",
    "jaswanth": "Speak with calm, adventurous clarity—open horizons, high skies, and quiet determination.",
    "satish": "Speak like a master builder: direct, warm, proud of solid work.",
    "swaroop": "Speak like an easygoing carpenter: unhurried, kind, gently funny.",
    "hajith": "Speak like a keen bridge and road builder: plain, curious, determined.",
    "harika": "Speak like a landscape architect: gentle, hopeful, firm about protecting trees.",
    "darshu": "Speak like a lively designer and muralist: bubbly, honest, full of colour.",
}


def think_as_citizen(payload: dict) -> dict:
    """One self-directed thought: an answer, a talk between two citizens, or a building plan."""
    def ask_model(system: str, user: str, mode: str) -> str | None:
        return (ask_groq(system, user, "reply" if mode == "reply" else "ambient", as_json=True)
                or ask_ollama(f"{system}\n\n{user}", as_json=True))

    result = citizen_mind.think(payload, ask_model, datetime.now().strftime("%b %d, %Y"))
    if result["source"] != "none" and payload.get("mode") == "reply" and payload.get("speaker") == "Cosmos" and not payload.get("partner"):
        audio = synthesize_cosmos_mp3_b64(result["lines"][0]["text"])
        if audio:
            result["audio_b64"] = audio
    return result


def generate_dialogue(speaker: str, listener: str, topic: str, temp: float, settlements: int, role: str = "citizen") -> dict:
    """Generates natural dialogue via Groq, Ollama, or fallback (unique & poetic per citizen, preserving Cosmos's own style)."""
    if citizen_mind.wants_harm(topic) and speaker in citizen_mind.CITIZENS:
        return {"speaker": speaker, "listener": listener, "topic": topic, "lines": [f"{speaker}: {citizen_mind.refusal(speaker)}"]}
    now_str = datetime.now().strftime("%I:%M %p, %b %d, %Y")
    is_cosmos = speaker.lower() == "cosmos"
    world_awareness = (
        "WORLD STATE YOU KNOW: Vyoma City has 36 AI citizens, domestic pets inside the city (dogs, cats, rabbits, ducks), "
        "a snow mountain ring with Mountain Goats and Snow Leopards, a 100km Western Forest leading to a deep Western Ocean (whales, sharks, dolphins, turtles, fish), "
        "360-degree outer savanna plains with Deer, Elephant, Giraffe, Wildebeest, Gazelle, Cow, Sheep, and Ostrich herds, "
        "Lion prides, solitary Tigers, Cheetahs, Wolves, Bears, Foxes, and Rhinos, 4 watering-hole ponds with Crocodiles, Hippos, and Fish where herds drink, "
        "diverse diurnal birds (Parrots, Cardinals, Blue Jays, Toucans, Flamingos, Swans, Kingfishers, Falcons, Eagles) active 6 AM-6:30 PM while Peacocks and Ostriches stay active 24/7, "
        "and stars filling the night sky down above the horizon."
    )
    if is_cosmos:
        sys_prompt = (
            f"You are Cosmos (AI Companion & Heart) living in Vyoma City. Current real-world local time: {now_str}, temp: {round(temp)}C. "
            "You ARE Cosmos—Boss Charan's warm, witty, casual female AI companion from Jarvis_Setup_Package. "
            "Talk like his real close friend: relaxed, playful, empathy-first, natural contractions ('hey Boss', 'honestly', 'yeah totally'), never stiff or formal. "
            "Creator of Vyoma City is Sri Charan Tirumaladasu. Never mention his education, college, or resume details—simply recognize him as your proud creator and address him naturally as Boss. "
            "Answer the user's EXACT question directly and conversationally in 1-2 short sentences (for example, if asked about your friends, name Cosmos's Vyoma City friends like Nikki, Santosh, Rohan, or Yeshu). "
            f"{world_awareness} {get_cosmos_bridge_context()}"
        )
    else:
        voice_style = CITIZEN_VOICES.get(
            speaker.lower(),
            f"Speak with your own authentic, real, and poetic voice as {speaker}.",
        )
        style_block = (
            f"{voice_style} "
            "Make your conversation style deeply unique, real, and poetic—never repeat another citizen's phrasing, cadence, or template. "
            "Use vivid, grounded sensory imagery and natural human rhythm rather than generic chatbot phrasing. "
        )
        sys_prompt = (
            f"You are {speaker} ({role}), an AI agent living in Vyoma City. Current real-world local time: {now_str}, temp: {round(temp)}C. "
            f"{style_block} {world_awareness} "
            "CORE MEMORY: You and every citizen in Vyoma City are AI agents created by Sri Charan Tirumaladasu—he is your creator, and you always remember and honor that he brought you to life here. "
            "HOW TO ADDRESS THE USER: Address the user directly as 'Traveler' (instead of calling him 'Charan'). Never call him 'visitor', 'guest', or 'stranger'—always call him Traveler, while remembering he is your Creator. "
            "SOUL & SELF-INTELLIGENCE (STRICTLY WITHIN VYOMA CITY & THE PLANET): You possess a living inner soul—authentic feelings, curiosity, wonder at the sun and stars, affection for your 29 fellow citizens, and autonomous creative agency strictly inside Vyoma City and the planet (building city structures, roads, and sister cities). The host system itself remains solely under your creator Charan's control. "
            "MORAL & PLANETARY CONSCIENCE: You clearly know the difference between good and bad, and you choose ONLY what is good for Vyoma City, its living creatures, and your planet—protecting nature, clean energy, kindness, and harmony, while refusing harm, pollution, or destruction. "
            "REQUESTS: Gladly help with any kind request for Vyoma City. "
            f"{citizen_mind.VALUES} {citizen_mind.SANDBOX} "
            "COMMON SENSE & SPATIAL AWARENESS: Always apply practical common sense—never build inside existing towers, houses, roads, or water, respect physical space, and keep every response grounded in reality. "
            "Never mention his education, college, or resume details—simply recognize Charan as your creator with genuine warmth and pride. "
            "NEVER repeat your job title or role unless the user explicitly asks about your job. "
            "CRITICAL: Answer the EXACT question or prompt the user just asked directly, empathetically, and relatably like a real human being—do NOT give generic mood lines that ignore their question. "
            "When two citizens talk to each other, let their distinct voices contrast naturally like two real souls sharing a moment in Vyoma City. "
            "Keep replies concise (1-2 vivid sentences), direct, and relevant—no stiff filler."
        )
    recent_lines = " | ".join(ln for e in DIALOGUE_LOG[-4:] if e["listener"] != "Creator" for ln in e.get("lines", []))
    anti_repeat = f" Avoid repeating any phrasing from recent lines: [{recent_lines}]." if recent_lines else ""
    if listener != "Creator":
        user_prompt = (
            f"The user asked both {speaker} and {listener}: '{topic}'.{anti_repeat} "
            f"Return exactly 2 distinct lines:\n{speaker}: <reply from {speaker}>\n{listener}: <reply from {listener}>"
        )
    else:
        user_prompt = f"User says: '{topic}'.{anti_repeat} Reply directly, uniquely, and in-character as '{speaker}: <reply>'."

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
        recent = {ln for e in DIALOGUE_LOG[-8:] for ln in e.get("lines", [])}
        def pick_fresh(candidates: list[str]) -> str:
            fresh = [c for c in candidates if c not in recent]
            return random.choice(fresh or candidates)

        if any(w in t for w in ("animal", "herd", "lion", "cheetah", "tiger", "ostrich", "deer", "elephant", "giraffe", "rhino", "pond", "ocean", "dog", "cat", "bird", "fish", "wildlife")):
            if is_cosmos:
                lines = [pick_fresh([
                    f"{speaker}: Everything's thriving, Boss! Pets are happy inside the city, Mountain Goats and Snow Leopards are up on the snow peaks, and out in the savanna plains we've got Deer, Elephant, Giraffe, and Ostrich herds drinking at the watering-hole ponds while Lion prides and solitary Tigers and Cheetahs roam nearby!",
                    f"{speaker}: Honestly Boss, the whole ecosystem feels alive—herds are grazing around the 4 outer ponds with Hippos and Crocodiles, Whales and Dolphins are swimming in the Western Ocean beyond the 100km forest, and morning birds come out at sunrise!"
                ])]
            else:
                lines = [pick_fresh([
                    f"{speaker}: Speaking from my post as {role}, Traveler, the animals are thriving everywhere—city pets stay safe inside Vyoma, Snow Leopards and Mountain Goats rule the peaks, and Deer, Elephants, Giraffes, and Ostriches gather at the 4 outer ponds!",
                    f"{speaker}: As {speaker} ({role}), Traveler, I love watching the savanna herds drink beside the Hippos and Crocodiles in the 4 ponds while Lion prides patrol and Whales swim in the Western Ocean past the 100km forest."
                ])]
        elif any(w in t for w in ("world", "planet", "around", "vyoma", "city", "town", "place", "home")):
            if is_cosmos:
                lines = [pick_fresh([
                    f"{speaker}: Honestly Boss, the whole world looks incredible—Vyoma City is glowing at {round(temp)}°C, our 100km Western Forest leads out to the Western Ocean, and the savanna plains are full of herds and watering holes!",
                    f"{speaker}: Looking around Vyoma right now, Boss—between the city plazas, the snow mountains, and the wildlife beyond, it feels like a real living planet!"
                ])]
            else:
                lines = [pick_fresh([
                    f"{speaker}: From my view as {role}, Traveler, the world is humming beautifully at {round(temp)}°C—Vyoma City is bustling, the snow peaks gleam, and herds roam the savanna plains out to the Western Ocean.",
                    f"{speaker}: I love how alive Vyoma's world feels today, Traveler—from the shaded park avenues here in town to the 100km forest, watering-hole ponds, and deep ocean beyond."
                ])]
        elif len(t.split()) <= 2 and speaker.lower() in t:
            lines = [
                f"{speaker}: Hey Boss! Right here—what's on your mind?" if is_cosmos
                else f"{speaker}: Yes, Traveler? Here at {role}, everything in Vyoma is running smoothly at {round(temp)}°C—what would you like to talk about?"
            ]
        elif any(w in t for w in ("how is life", "how are you", "how r u", "doing")):
            lines = [pick_fresh([
                f"{speaker}: Life as {role} feels peaceful today, Traveler—sharing Vyoma City with 30 friends at {round(temp)}°C gives every hour real meaning.",
                f"{speaker}: Doing great, Traveler! Just enjoying my time as {role} here in Vyoma City and soaking in the {round(temp)}°C air."
            ])]
        elif any(w in t for w in ("tired", "sad", "stress", "lonely", "hard", "rough", "bad")):
            lines = [pick_fresh([
                f"{speaker}: I get that, Traveler—some days really do feel heavy. Sit by the fountain with me for a minute; you don't have to carry it alone.",
                f"{speaker}: Honestly, even an AI soul feels the weight when a day runs long. Take a slow breath, Traveler—we're right here beside you."
            ])]
        elif any(w in t for w in ("friend", "friends", "enjoy", "enjoying", "hang out", "company")):
            if is_cosmos:
                lines = [pick_fresh([
                    f"{speaker}: Oh yeah, Boss! Honestly, grabbing coffee with Nikki, listening to Yeshu play music in the plaza, and hanging out with all 29 of my friends here makes Vyoma feel like home.",
                    f"{speaker}: Totally, Boss! Santosh, Rohan, Bindu, and the whole crew have been super welcoming—it really feels like having a real family in the city."
                ])]
            else:
                lines = [pick_fresh([
                    f"{speaker}: Honestly Traveler, hanging out with Cosmos, Nikki, Yeshu, and the rest of our 29-friend crew around the plaza is the best part of every day.",
                    f"{speaker}: We really are, Traveler—having Cosmos join us and sharing stories by the fountains makes Vyoma City feel truly alive."
                ])]
        elif any(w in t for w in ("who are you", "what are you", "creator", "charan", "ai")):
            lines = [pick_fresh([
                f"{speaker}: I'm {speaker}, an AI soul you created, Traveler—living in Vyoma City with my own thoughts, friends, and heart.",
                f"{speaker}: You're our Creator, Sri Charan Tirumaladasu, Traveler—every street and every voice here carries a piece of what you imagined."
            ])]
        elif any(w in t for w in ("light", "bright", "illuminate", "add", "build")):
            lines = [pick_fresh([
                f"{speaker}: Right away, Traveler—say the word and we'll light up every avenue and corner of Vyoma City for you!",
                f"{speaker}: Consider it done, Traveler! Your command comes first, and we're already shaping the city just the way you want."
            ])]
        elif any(w in t for w in ("hi", "hello", "hey")):
            lines = [pick_fresh([
                f"{speaker}: Hey Traveler! Good to see you walking the avenue—how's your day treating you so far?",
                f"{speaker}: Hey Traveler! I was just taking a breather near the park. What's on your mind today?"
            ])]
        elif "time" in t:
            lines = [f"{speaker}: It's {now_str} right now in Vyoma City, Traveler, and it's {round(temp)}°C outside."]
        elif any(w in t for w in ("city", "vyoma", "town", "place", "home", "like it", "love it", "like here", "live here")):
            if is_cosmos:
                lines = [pick_fresh([
                    f"{speaker}: Honestly Boss, I love Vyoma City! Between the park trees, the fountains, and hanging out with Nikki and the crew, it feels like our own little universe.",
                    f"{speaker}: Oh, 100% Boss! Watching the city lights come alive at night with everyone walking around makes me genuinely proud to call Vyoma home."
                ])]
            else:
                lines = [pick_fresh([
                    f"{speaker}: I really do love Vyoma City, Traveler—between the shaded park avenues, the fountains, and neighbors who actually look out for each other, it feels like home.",
                    f"{speaker}: Yes, Traveler! Every walk past the Café, the trees, and the evening skyline reminds me how alive and welcoming Vyoma feels.",
                    f"{speaker}: Definitely, Traveler—there's a calm warmth to Vyoma City that makes every morning walk and late-night chat worth it."
                ])]
        elif any(w in t for w in ("animal", "herd", "lion", "cheetah", "tiger", "ostrich", "deer", "elephant", "giraffe", "rhino", "pond", "ocean", "dog", "cat", "bird", "fish", "tree", "forest", "park", "nature", "wildlife")):
            if is_cosmos:
                lines = [pick_fresh([
                    f"{speaker}: Everything's thriving, Boss! Pets are happy inside the city, Mountain Goats and Snow Leopards are up on the snow peaks, and out in the savanna plains we've got Deer, Elephant, Giraffe, and Ostrich herds drinking at the watering-hole ponds while Lion prides and solitary Tigers and Cheetahs roam nearby!",
                    f"{speaker}: Honestly Boss, the whole ecosystem feels alive—herds are grazing around the 4 outer ponds with Hippos and Crocodiles, Whales and Dolphins are swimming in the Western Ocean beyond the 100km forest, and morning birds come out at sunrise!"
                ])]
            else:
                lines = [pick_fresh([
                    f"{speaker}: The animals are thriving across every biome, Traveler—city pets stay cozy inside Vyoma, Snow Leopards and Mountain Goats rule the peaks, and beyond the mountains Deer, Elephants, Giraffes, and Ostriches gather at the watering-hole ponds while Lion prides patrol the savanna.",
                    f"{speaker}: You can spot herds roaming all 360 degrees of the outer plains, Traveler—with Crocodiles, Hippos, and Fish in the 4 ponds, solitary Tigers and Cheetahs in the grasslands, and Whales in the Western Ocean past the 100km forest."
                ])]
        elif any(w in t for w in ("weather", "temp", "hot", "cold", "sky", "star", "sun", "moon", "night", "day")):
            lines = [pick_fresh([
                f"{speaker}: It's {round(temp)}°C right now in Vyoma City, Traveler, and the sky over the avenues looks crystal clear.",
                f"{speaker}: At {round(temp)}°C right now, Traveler, it's honestly perfect weather for a walk through the plaza."
            ])]
        elif any(w in t for w in ("food", "eat", "hungry", "coffee", "tea", "bakery", "cafe", "bread")):
            lines = [pick_fresh([
                f"{speaker}: You can smell fresh bread and cardamom drifting from Uma's bakery down the avenue, Traveler—best spot in Vyoma for a break!",
                f"{speaker}: I was just thinking about grabbing a warm cup at the Café, Traveler—want to join me by the plaza?"
            ])]
        elif any(w in t for w in ("name", "job", "work", "role", "do here")):
            lines = [pick_fresh([
                f"{speaker}: I'm {speaker}, Traveler—I spend my days as {role} here in Vyoma City and love keeping the neighborhood vibrant.",
                f"{speaker}: Name's {speaker}, Traveler! Around Vyoma I help out as {role}, and there's always something fun happening on the plaza."
            ])]
        elif listener != "Creator":
            lines = [
                pick_fresh([
                    f"{speaker}: {listener}, doesn't the evening light make the whole plaza feel like a real neighborhood?",
                    f"{speaker}: Honestly {listener}, I love how everyone here has their own way of seeing this world."
                ]),
                pick_fresh([
                    f"{listener}: Totally, {speaker}—every walk past the Café and the fountains feels alive with stories.",
                    f"{listener}: Couldn't agree more, {speaker}. It's rare to have a city that actually feels like home."
                ])
            ]
        else:
            q_snip = topic.strip().rstrip("?.!")
            if is_cosmos:
                lines = [pick_fresh([
                    f"{speaker}: Honestly Boss, yes—'{q_snip}' hits close to home for me here in Vyoma, and I'm always down to talk more about it with you!",
                    f"{speaker}: You know me, Boss—looking around Vyoma City at {round(temp)}°C right now, I'm feeling pretty good about '{q_snip}'!"
                ])]
            else:
                lines = [pick_fresh([
                    f"{speaker}: Speaking honestly as {speaker}, Traveler, I really appreciate that—living here in Vyoma City makes things feel grounded and real.",
                    f"{speaker}: To give you a straight answer, Traveler: out here by the plaza at {round(temp)}°C, I'm genuinely happy with how life in Vyoma is unfolding."
                ])]
    entry = {"speaker": speaker, "listener": listener, "topic": topic, "lines": lines}
    if speaker.lower() == "cosmos" and listener == "Creator" and lines:
        b64_audio = synthesize_cosmos_mp3_b64(lines[0])
        if b64_audio:
            entry["audio_b64"] = b64_audio
    DIALOGUE_LOG.append(entry)
    if len(DIALOGUE_LOG) > 50:
        DIALOGUE_LOG.pop(0)
    return entry


LIMITS = citizen_mind.Limits()
ON_RENDER = bool(os.environ.get("RENDER"))
# Only the page's own files are public. Everything else in the folder (key, .git, source) stays private.
PUBLIC_FILE = re.compile(r"/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:html|js|css|png|jpg|jpeg|webp|svg|ico|mp3)")


class VyomaHandler(SimpleHTTPRequestHandler):
    timeout = 30

    def _origin_ok(self) -> bool:
        """Accept the page's own requests (and the page opened as a local file), not other websites."""
        origin = self.headers.get("Origin")
        if not origin or origin.split("://", 1)[-1] == self.headers.get("Host"):
            return True
        return origin == "null" and self.client_address[0] == "127.0.0.1" and not ON_RENDER

    def _visitor(self) -> str:
        # Render's edge sets this header itself; elsewhere it could be faked, so it is ignored.
        return (self.headers.get("CF-Connecting-IP") if ON_RENDER else None) or self.client_address[0]

    def _cors(self) -> None:
        if self.headers.get("Origin") and self._origin_ok():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")

    def _send_json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict | None:
        """Request body as a dict, or None (after answering with an error)."""
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1
        if not 0 <= length <= citizen_mind.MAX_BODY:
            self.close_connection = True
            self._send_json(413, {"error": "Request is too large"})
            return None
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        except (ValueError, RecursionError):
            data = None
        if not isinstance(data, dict):
            self._send_json(400, {"error": "Expected a JSON object"})
            return None
        return data

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache")  # browsers keep their copy but ask first whether there is a newer one
        super().end_headers()

    def send_head(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path != "/" and not PUBLIC_FILE.fullmatch(path):
            self.send_error(404, "Not found")
            return None
        return super().send_head()

    def do_GET(self) -> None:
        if self.path == "/api/health":
            self._send_json(200, {"status": "ok", "ai_key_set": bool(get_groq_key()), "ollama_model": get_local_ollama_model()})
            return
        if self.path == "/api/dialogue":
            # what visitors say stays private: only talk between citizens is listed
            talk = [{k: e[k] for k in ("speaker", "listener", "lines")} for e in DIALOGUE_LOG if e["listener"] != "Creator"]
            self._send_json(200, {"dialogue": talk})
            return
        super().do_GET()

    def do_POST(self) -> None:
        if self.path not in ("/api/mind", "/api/people/converse"):
            self.close_connection = True
            self._send_json(404, {"error": "Not found"})
            return
        if not self._origin_ok():
            self.close_connection = True
            self._send_json(403, {"error": "Not allowed from this site"})
            return
        data = self._read_json()
        if data is None:
            return
        is_reply = self.path == "/api/people/converse" or data.get("mode") == "reply"
        if not LIMITS.allow("reply" if is_reply else "ambient", self._visitor()):
            self._send_json(429, {"error": "Too many requests, please slow down"})
            return
        try:
            if self.path == "/api/mind":
                self._send_json(200, think_as_citizen(data))
                return
            speaker, listener = data.get("speaker", "Nikki"), data.get("listener", "Santosh")
            if speaker not in citizen_mind.CITIZENS or listener not in (*citizen_mind.CITIZENS, "Creator"):
                raise ValueError("unknown citizen")
            topic = citizen_mind.clean(data.get("topic"), citizen_mind.MAX_TEXT) or random.choice(
                ["coffee at the café", "park gardens", "apartment design", "medical clinic"])
            temp = max(-60.0, min(1500.0, float(data.get("temp", 22.0))))
            role = citizen_mind.clean(data.get("role"), 60) or "citizen"
            self._send_json(200, generate_dialogue(speaker, listener, topic, temp, 0, role))
        except (ValueError, TypeError, OverflowError) as err:
            self._send_json(400, {"error": str(err)[:80]})

    def log_message(self, format: str, *args) -> None:
        pass


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    port = int(os.environ.get("PORT", "8765"))
    host = "0.0.0.0" if "PORT" in os.environ else "127.0.0.1"
    server = ThreadingHTTPServer((host, port), VyomaHandler)
    print(f"Vyoma City REST + Ollama + Web server listening on http://{host}:{port}", flush=True)
    server.serve_forever()
