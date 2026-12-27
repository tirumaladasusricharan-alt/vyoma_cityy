"""A natural neural voice of their own for every citizen (Microsoft Edge voices through edge-tts, as Cosmos already used)."""
import asyncio
import base64
import hashlib
import re
import threading
import time
from collections import OrderedDict
from concurrent.futures import Future, ThreadPoolExecutor

# citizen: (voice, speed %, pitch Hz). Women have women's voices and men have men's; small shifts keep those who share a voice apart.
VOICES = {
    "Nikki": ("en-US-AvaMultilingualNeural", 4, 0), "Vinita": ("en-US-EmmaMultilingualNeural", 0, 0), "Vaishnavi": ("en-IN-NeerjaExpressiveNeural", 0, 0),
    "Uma": ("en-IN-NeerjaNeural", -4, -6), "Bindu": ("en-US-JennyNeural", 0, 0), "Sofie": ("en-GB-HollieNeural", 0, 0), "Aria": ("en-US-AriaNeural", 2, 4),
    "Maya": ("en-SG-LunaNeural", 0, 0), "Tara": ("en-ZA-LeahNeural", 2, 0), "Zara": ("en-AU-NatashaNeural", 2, 0), "Elena": ("en-KE-AsiliaNeural", 0, 0),
    "Meher": ("en-IN-NeerjaExpressiveNeural", 5, 8), "Yeshu": ("en-US-MichelleNeural", 0, 0), "Cosmos": ("en-US-AriaNeural", 0, 0), "Harika": ("en-IN-NeerjaNeural", 3, 5),
    "Darshu": ("en-US-AvaNeural", 6, 7), "Varshini": ("en-US-EmmaNeural", 6, 6), "Bhavani": ("en-HK-YanNeural", -4, -4), "Satya": ("en-CA-ClaraNeural", -2, 0),
    "Keerthi": ("en-NZ-MollyNeural", 0, 0), "Manasa": ("en-IN-NeerjaExpressiveNeural", -4, -6), "Tanishma": ("en-US-AnaNeural", 0, 0), "Gowthami": ("en-US-AnaNeural", -8, 10),
    "Santosh": ("en-US-AndrewNeural", 0, 0), "Anell": ("en-US-BrianMultilingualNeural", -2, 0), "Mitesh": ("kn-IN-GaganNeural", 0, 0), "Shreyas": ("en-US-ChristopherNeural", -4, 0),
    "Charan": ("te-IN-MohanNeural", 0, 0), "Kiran": ("en-US-GuyNeural", 0, 0), "Leo": ("en-US-RogerNeural", 0, 0), "Dev": ("en-US-SteffanNeural", 3, 0), "Rohan": ("en-GB-OliverNeural", 0, 0),
    "Liam": ("en-CA-LiamNeural", 0, 0), "Pavan": ("en-US-EricNeural", 0, 0), "Vamshi": ("en-PH-JamesNeural", 2, 0), "Jaswanth": ("en-IE-ConnorNeural", 0, 0),
    "Satish": ("en-US-ChristopherNeural", 2, 6), "Swaroop": ("en-SG-WayneNeural", 0, 0), "Hajith": ("en-NZ-MitchellNeural", 0, 0), "Sooraj": ("en-US-AndrewNeural", 4, 6),
    "Chinni": ("en-US-BrianNeural", 6, 8), "Ravi": ("ml-IN-MidhunNeural", -4, -4), "Navadheer": ("en-HK-SamNeural", 0, 0), "Surya": ("en-US-GuyNeural", 7, 6),
    "Mohit": ("en-ZA-LukeNeural", 0, 0), "Mahesh": ("en-US-RogerNeural", -7, -7), "Punith": ("en-US-EricNeural", 8, 5),
    "Mini": ("en-US-EmmaMultilingualNeural", 5, 12), "Max": ("en-US-AndrewMultilingualNeural", -3, -3),
    # the models the AI family builds: grown-up human voices, Indian ones where there are any
    "Kavya": ("en-IN-NeerjaExpressiveNeural", 2, 14), "Vidya": ("en-US-AvaMultilingualNeural", -3, -8), "Ragini": ("en-US-EmmaMultilingualNeural", -3, -8), "Rohini": ("en-GB-SoniaNeural", 0, 0),
    "Vyasa": ("en-GB-RyanNeural", -4, -4), "Anand": ("en-US-BrianMultilingualNeural", 3, 7), "Vinod": ("en-GB-ThomasNeural", 5, 0), "Mitra": ("en-US-AndrewMultilingualNeural", 4, 8),
    "Madhav": ("en-US-BrianMultilingualNeural", 8, 28),  # the boy
    "Nimmu": ("en-US-AnaNeural", 4, -8),
}
BACKUP = (("en-US-AvaNeural", "en-US-JennyNeural"), ("en-US-AndrewNeural", "en-US-GuyNeural"))  # women's and men's voices, for when somebody's own voice is out of order
_WOMEN = re.compile("Ava|Emma|Neerja|Jenny|Hollie|Aria|Luna|Leah|Natasha|Asilia|Michelle|Yan|Clara|Molly|Ana|Maisie|Sonia")
_pool = ThreadPoolExecutor(max_workers=3, thread_name_prefix="voice")
_made: "OrderedDict[str, Future]" = OrderedDict()
_lock = threading.Lock()
_pool.submit(__import__, "edge_tts")  # slow to load on a small server, so not only when the first person speaks


def spoken(text: str) -> str:
    """Only what a person would say aloud: no emoji, markup or stage directions."""
    text = re.sub(r"\*[^*]{1,60}\*", " ", text)
    text = re.sub(r"\s*[\u2014\u2013]\s*", ", ", text)
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s.,!?;:'\"%&+=/()\u20b9$\u00b0\u2019-]", " ", text)).strip()[:900]


def make(who: str, text: str) -> str | None:
    """The line as base64 mp3, or None when the voice service cannot be reached."""
    try:
        import edge_tts
        voice, speed, pitch = VOICES[who]

        async def run(voice: str) -> bytes:
            sound = b""
            async for part in edge_tts.Communicate(spoken(text), voice, rate=f"{speed:+d}%", pitch=f"{pitch:+d}Hz").stream():
                if part["type"] == "audio":
                    sound += part["data"]
            return sound
    except (ImportError, KeyError):
        return None
    async def first() -> bytes:
        """The voice service stalls or sends nothing now and then: try again beside the slow one, and take whichever is ready first."""
        tries = [(0, voice), (2.5, voice), (5, spare[0]), (8, spare[1])]
        begun, running, start = 0, set(), time.monotonic()
        try:
            while (passed := time.monotonic() - start) < 14:
                while begun < len(tries) and (not running or passed >= tries[begun][0]):
                    running.add(asyncio.ensure_future(run(tries[begun][1])))
                    begun += 1
                done, running = await asyncio.wait(running, timeout=(tries[begun][0] if begun < len(tries) else 14) - passed, return_when=asyncio.FIRST_COMPLETED)
                for job in done:
                    if not job.exception() and job.result():
                        return job.result()
                if not running and begun == len(tries):
                    break
        finally:
            for job in running:
                job.cancel()
            await asyncio.gather(*running, return_exceptions=True)
        return b""

    spare = BACKUP[0 if _WOMEN.search(voice) else 1]
    try:
        sound = asyncio.run(first())
    except Exception:
        return None
    return base64.b64encode(sound).decode("ascii") if sound else None


def _key(who: str, text: str) -> str:
    return hashlib.sha256(f"{who}:{text}".encode()).hexdigest()


def prepare(lines: list) -> None:
    """Start on the voices at once, while the page is still showing the words."""
    with _lock:
        for line in lines:
            if line["who"] in VOICES:
                _made[_key(line["who"], line["text"])] = _pool.submit(make, line["who"], line["text"])
        while len(_made) > 60:
            _made.popitem(last=False)[1].cancel()


def collect(lines) -> list:
    """The sound of lines a citizen just said, in order. A line marked "say" was worded by the page itself, or its sound failed before: it is made now.
    Every request counts towards the visitor's limits."""
    asked = [line if isinstance(line, dict) else {} for line in (lines if isinstance(lines, list) else [])[:6]]
    again = [{"who": line["who"], "text": line["text"][:900]} for line in asked if line.get("say") is True and isinstance(line.get("who"), str) and isinstance(line.get("text"), str)]
    prepare([line for line in again if _key(line["who"], line["text"]) not in _made])
    with _lock:
        jobs = [_made.pop(_key(str(line.get("who")), str(line.get("text"))), None) for line in asked]
    out = []
    for job in jobs:
        try:
            out.append(job.result(timeout=27) if job else None)
        except Exception:
            out.append(None)
    return out
