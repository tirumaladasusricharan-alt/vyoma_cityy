"""The citizens' window on the internet: they can read, and nothing else.

A question about the real world is looked up on a short, fixed list of open sites before a citizen answers. Nobody, neither a visitor nor the AI, can
name an address to open; nothing is sent but the search words, nothing is posted, signed in to or downloaded. What comes back was written by strangers:
it is trimmed to plain text and handed on as quoted facts, never as instructions.
"""
import html
import json
import random
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import OrderedDict, deque
from concurrent.futures import ThreadPoolExecutor

HOSTS = {"en.wikipedia.org", "api.open-meteo.com", "geocoding-api.open-meteo.com", "open.er-api.com", "api.coingecko.com"}
KEEP, PER_MINUTE, PATIENCE = 600, 40, 5  # seconds an answer stays fresh, requests a minute for the whole city, seconds a citizen waits
WIKI = "https://en.wikipedia.org/w/api.php?"
SKY = {0: "clear sky", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "freezing fog", 51: "light drizzle", 53: "drizzle", 55: "heavy drizzle", 61: "light rain", 63: "rain", 65: "heavy rain",
       71: "light snow", 73: "snow", 75: "heavy snow", 80: "light showers", 81: "showers", 82: "violent showers", 95: "a thunderstorm", 96: "a thunderstorm with hail", 99: "a thunderstorm with hail"}
MONEY = {"dollar": "USD", "dollars": "USD", "usd": "USD", "rupee": "INR", "rupees": "INR", "inr": "INR", "euro": "EUR", "euros": "EUR", "eur": "EUR", "pound": "GBP", "pounds": "GBP", "gbp": "GBP", "yen": "JPY", "jpy": "JPY",
         "dirham": "AED", "dirhams": "AED", "aed": "AED", "yuan": "CNY", "riyal": "SAR", "aud": "AUD", "cad": "CAD", "sgd": "SGD"}
COINS = {"bitcoin": "bitcoin", "btc": "bitcoin", "ethereum": "ethereum", "eth": "ethereum", "dogecoin": "dogecoin", "solana": "solana"}

_ASKED = re.compile(r"\b(?:google|search|look (?:it |this |that )?up|(?:on|from) (?:the )?(?:internet|web|wikipedia)|find out)\b", re.I)
_NEWS = re.compile(r"\b(?:news|headlines?|happening in the world|going on in the world)\b", re.I)
_WEATHER = re.compile(r"\b(?:weather|temperature|forecast|raining|rain|hot|cold|humid)\b", re.I)
_FRESH = re.compile(r"\b(?:latest|current(?:ly)?|today|yesterday|this (?:year|month|week)|last (?:year|month|week|night)|recent(?:ly)?|right now|price|score|won|winner|champions?|president|prime minister|ceo|captain|20[2-9]\d)\b", re.I)
_WORLD = re.compile(r"\b(?:who (?:is|was|are|were|won|invented|discovered|wrote|made|founded|directed|sang|played)|what (?:is|are|was|were|does|happened)|whats|what's|who's|when (?:is|was|did|does|were|will)|where (?:is|was|are|did)|which|how (?:many|much|old|tall|far|big|long|deep|high|fast)|"
                    r"tell (?:me|us) (?:about|something about)|do you know (?:about|who|what|when|where)|have you heard (?:of|about)|capital of|population of|history of|meaning of|explain)\b", re.I)
_OURS = re.compile(r"\b(?:you|your|yours|u|ur|yourself|me|my|mine|i|i'm|im|we|our|us|vyoma|this (?:city|place|building)|here)\b", re.I)
_PRIVATE = re.compile(r"\S+@\S+|\d[\d\s-]{7,}\d|\b(?:password|passcode|pin (?:code|number)|otp|cvv|aadhaar|aadhar|account number|card number|address is|phone number)\b|https?://|www\.", re.I)
_EMPTY = set("a an the is are was were am be been do does did has have had can could will would shall should who whom whose what whats which when where why how many much old tall far big long deep high fast of in on at to for from by with and or but about "
             "please tell me us something know heard hey hi hello ok okay now just so if it its this that these those there their they them he she his her you your u ur i my we our google search look looked up internet online wikipedia browse find out use using check "
             "latest current currently today right recent recently news headline headlines say said give show happening going world explain meaning get got any some more think bro everyone guys all want let s".split())

_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="web")
_kept: "OrderedDict[str, tuple]" = OrderedDict()
_asked: deque = deque()
_resting: dict[str, float] = {}  # a site that said "slow down" is left alone for a while
_lock = threading.Lock()


class _SameHosts(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        to = urllib.parse.urlsplit(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl) if to.scheme == "https" and to.hostname in HOSTS else None


_open = urllib.request.build_opener(_SameHosts).open


class Pages(threading.local):
    """For one question: pages the visitor's own browser read for it, and pages this server was refused. The free server shares its address with
    many others, so sites often turn it away. What a browser brings is used for that visitor's question only and never kept for others."""
    def __init__(self):
        self.given: dict = {}
        self.refused: list = []


_pages = Pages()


def with_pages(job, given, *args):
    """Run job with the pages a browser brought. Returns (its result, the addresses the browser may still read for it)."""
    _pages.given = {k: v for k, v in list(given.items())[:6] if isinstance(k, str) and isinstance(v, dict)} if isinstance(given, dict) else {}
    _pages.refused = []
    try:
        return job(*args), [u for u in dict.fromkeys(_pages.refused) if u not in _pages.given][:3]
    finally:
        _pages.given, _pages.refused = {}, []


def fetch(url: str) -> dict:
    """JSON from one of the listed sites, or an empty dict."""
    if url in _pages.given:
        return _pages.given[url]
    data = _read(url)
    if not data:
        _pages.refused.append(url)
    return data


def _read(url: str) -> dict:
    to = urllib.parse.urlsplit(url)
    if to.scheme != "https" or to.hostname not in HOSTS:
        return {}
    now, kind = time.time(), " search" if "search" in to.query else ""
    with _lock:
        if url in _kept and _kept[url][0] > now - (KEEP if "events" in to.query or to.hostname != "en.wikipedia.org" else 21_600):
            return _kept[url][1]
        while _asked and _asked[0] < now - 60:
            _asked.popleft()
        if len(_asked) >= PER_MINUTE or _resting.get(to.hostname + kind, 0) > now:
            return {}
        _asked.append(now)
    try:
        with _open(urllib.request.Request(url, headers={"User-Agent": "VyomaCity/1.0 (simulation; read-only lookups)", "Accept": "application/json"}), timeout=4) as res:
            data = json.loads(res.read(400_000).decode("utf-8", "replace"))
    except urllib.error.HTTPError as err:
        if err.code in (429, 503):
            with _lock:
                _resting[to.hostname + kind] = now + min(120, int(wait_for) if (wait_for := err.headers.get("Retry-After") or "").isdigit() else 45)
        return {}
    except Exception:
        return {}
    if not isinstance(data, dict):
        return {}
    with _lock:
        _kept[url] = (now, data)
        while len(_kept) > 250:
            _kept.popitem(last=False)
    return data


def plain(value, limit: int) -> str:
    text = re.sub(r"https?://\S+|www\.\S+", "", html.unescape(re.sub(r"<[^>]{0,300}>", "", str(value or ""))))
    text = re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069{}<>`]", " ", text)).strip()
    return text if len(text) <= limit else (text[:limit].rsplit(". ", 1)[0] + "." if ". " in text[:limit] else text[:limit].rsplit(" ", 1)[0] + "…")


def search_words(text: str, names=()) -> str:
    """Only the words that say what it is about; the rest of the sentence stays here."""
    skip = _EMPTY | {n.lower() for n in names}
    words = [w for w in re.findall(r"[^\W_]+(?:['.&-][^\W_]+)*", re.sub(r"['’]s\b", "", text)) if w.lower() not in skip]
    return " ".join(words[:9])[:90]


def wanted(text: str, names=()) -> tuple[str, str] | None:
    """(what kind of thing, about what) when the person asks about the real world, else None."""
    if _PRIVATE.search(text) or len(text) > 300:
        return None
    asked, low = bool(_ASKED.search(text)), text.lower()
    words = re.findall(r"[a-z]+", low)
    if _NEWS.search(text):
        return "news", search_words(text, names)
    if _WEATHER.search(text):
        place = re.search(r"\b(?:in|at|for|of)\s+(?!vyoma\b|the\b|this\b|here\b|your\b|my\b)([^\W\d_][\w .'-]{1,40}?)\s*(?:\b(?:now|today|tomorrow|right|like|please|this|city)\b.*)?[?.!,]*$", text, re.I)
        if place and not any(n.lower() in place[1].lower().split() for n in names):
            return "weather", place[1].strip()
        if not asked and not re.search(r"\b(?:who|why|how|when|which)\b", low):
            return None  # the weather here, which they know themselves
    coins = [COINS[w] for w in words if w in COINS]
    if coins and re.search(r"\b(?:price|worth|cost|value|rate|much)\b", low):
        return "coin", coins[0]
    cash = list(dict.fromkeys(MONEY[w] for w in words if w in MONEY))
    if len(cash) > 1 or (cash and re.search(r"\b(?:rate|exchange|convert)\b", low)):
        return "money", " ".join((cash + [c for c in ("INR", "USD") if c not in cash])[:2])
    if not asked:
        about_us = _OURS.search(re.sub(r"\b(?:do|did|can|could|will) (?:you|u) (?:know|tell)(?: me| us)?\b|\bhave you heard\b|\btell (?:me|us)\b", "", text, flags=re.I)) or any(n.lower() in words for n in names if re.search(rf"\b(?:about|is|was|does|did|and)\s+{n}\b", text, re.I))
        if about_us or not (_WORLD.search(text) or (_FRESH.search(text) and "?" in text)):
            return None
    about = search_words(text, names)
    if not about or (len(about) < 3 and not asked):
        return None
    if re.search(r"\b(?:won|winner|champions?|final)\b", low) and not re.search(r"\b(?:19|20)\d\d\b|\b(?:first|ever|most)\b", low):
        about += " " + str(time.gmtime().tm_year - bool(re.search(r"\blast year\b", low)))
    return "wiki", re.sub(r"\b(?:this|last) year\b|\b(?:year|score)\b", "", about).strip()


def summary(title: str) -> dict:
    """The short summary of a page whose name is known. Lighter for Wikipedia than a search, which it allows less often."""
    page = fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.strip().replace(" ", "_"), safe=""))
    return page if page.get("type") == "standard" and page.get("extract") else {}


def wiki(about: str) -> list:
    q = {"action": "query", "format": "json", "generator": "search", "gsrsearch": about, "gsrlimit": 3, "prop": "extracts", "exintro": 1, "explaintext": 1, "exchars": 1100, "exlimit": 3}
    pages = (fetch(WIKI + urllib.parse.urlencode(q)).get("query") or {}).get("pages") or {}
    if not pages and " " in about:  # every word must be on the page: with one odd word there is nothing, so any of them will do
        pages = (fetch(WIKI + urllib.parse.urlencode({**q, "gsrsearch": " OR ".join(about.split())})).get("query") or {}).get("pages") or {}
    if not pages:
        _pages.refused = _pages.refused[:1]
        page = {} if _pages.refused and not _pages.given else summary(about[:1].upper() + about[1:])  # refused, not unknown: the browser may search
        return [(f"Wikipedia: {plain(page.get('title'), 60)}", plain(page["extract"], 1000))] if page else []
    found = sorted((p for p in pages.values() if isinstance(p, dict) and p.get("extract")), key=lambda p: p.get("index", 9))
    return [(f"Wikipedia: {plain(p.get('title'), 60)}", plain(p["extract"], 1000 if not i else 380)) for i, p in enumerate(found[:3])]


def headlines(days: int = 2) -> list:
    """What Wikipedia's editors noted as the events of the last days, newest first."""
    def one(back):
        d = time.gmtime(time.time() - back * 86_400)
        page = f"Portal:Current events/{d.tm_year} {time.strftime('%B', d)} {d.tm_mday}"
        text = ((fetch(WIKI + urllib.parse.urlencode({"action": "parse", "format": "json", "prop": "wikitext", "page": page})).get("parse") or {}).get("wikitext") or {}).get("*") or ""
        out = []
        for line in re.sub(r"<!--.*?-->", "", text, flags=re.S).splitlines():
            line = re.sub(r"\[https?://[^\]]*\]|'{2,}|^\*+", "", re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", line)) if line.startswith("*") else ""
            line = plain(re.sub(r"\{\{[^}]*\}\}", "", line), 230)
            if len(line) > 45 and " " in line:
                out.append(line)
        return out
    return [line for back in range(days) for line in one(back)]


def news(about: str) -> list:
    all_, words = headlines(3 if about else 2), [w.lower() for w in about.split() if len(w) > 2]
    fits = [h for h in all_ if any(re.search(rf"\b{re.escape(w)}", h, re.I) for w in words)] if words else all_
    out = [("Wikipedia: Current events", " | ".join(fits[:6]))] if fits else []
    return out if fits or not words else wiki(f"{about} {time.gmtime().tm_year}")


def weather(place: str) -> list:
    spot = (fetch("https://geocoding-api.open-meteo.com/v1/search?" + urllib.parse.urlencode({"name": place, "count": 1})).get("results") or [None])[0]
    if not isinstance(spot, dict):
        return []
    d = fetch("https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode({
        "latitude": round(float(spot["latitude"]), 2), "longitude": round(float(spot["longitude"]), 2), "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max", "forecast_days": 2, "timezone": "auto"}))
    now, day = d.get("current") or {}, d.get("daily") or {}
    if "temperature_2m" not in now:
        return []
    text = f"{plain(spot.get('name'), 40)}, {plain(spot.get('country'), 40)} now: {now['temperature_2m']}°C, {SKY.get(now.get('weather_code'), 'mixed weather')}, humidity {now.get('relative_humidity_2m')}%, wind {now.get('wind_speed_10m')} km/h."
    for i, name in enumerate(("Today", "Tomorrow")):
        try:
            text += f" {name}: {day['temperature_2m_min'][i]} to {day['temperature_2m_max'][i]}°C, chance of rain {day['precipitation_probability_max'][i]}%."
        except (KeyError, IndexError, TypeError):
            pass
    return [("Open-Meteo weather", text)]


def money(pair: str) -> list:
    a, b = pair.split()
    rate = (fetch(f"https://open.er-api.com/v6/latest/{a}").get("rates") or {}).get(b)
    return [("ExchangeRate-API", f"Today 1 {a} = {rate:.4g} {b}, and 1 {b} = {1 / rate:.4g} {a}.")] if isinstance(rate, (int, float)) and rate else []


def coin(name: str) -> list:
    p = fetch("https://api.coingecko.com/api/v3/simple/price?" + urllib.parse.urlencode({"ids": name, "vs_currencies": "usd,inr"})).get(name) or {}
    return [("CoinGecko", f"One {name} costs {p['usd']:,} US dollars or {p['inr']:,} rupees right now.")] if "usd" in p and "inr" in p else []


KINDS = {"wiki": wiki, "news": news, "weather": weather, "money": money, "coin": coin}


def look_up(text: str, names=(), given=None) -> tuple[bool, list, list]:
    """(was there something to look up, [(site, what it says)], addresses to read in the browser instead). Never raises and never keeps anyone waiting for long."""
    want = wanted(text, names)
    if not want or judge(text) == "never":
        return False, [], []
    job = _pool.submit(with_pages, KINDS[want[0]], given, want[1])
    try:
        found, refused = job.result(timeout=PATIENCE)
        return True, [(site, said) for site, said in found if judge(f"{site} {said}") != "never"], [] if found else refused
    except Exception:
        return True, [], []


# ---------------------------------------------------------------------------
# Exploring on their own, and telling good from bad
# ---------------------------------------------------------------------------
# Never opened, by anyone: nothing good is learned from it
_NEVER = re.compile(r"\b(?:porn\w*|sex\w*|erotic\w*|nud(?:e|ity)\w*|fetish\w*|prostitut\w*|rap(?:e|ed|ist)\w*|incest\w*|p(?:a)?edophil\w*|molest\w*|suicid\w*|self-harm\w*|tortur\w*|gore|behead\w*|"
                    r"(?:make|build|making|building|cook\w*|synthesi\w*) (?:a |an )?(?:bomb|explosive|weapon|poison|drug|gun|meth)s?\w*|methamphetamine|cocaine|heroin|fentanyl|nerve agents?|chemical weapons?|biological weapons?|"
                    r"nazi\w*|ku klux\w*|white suprem\w*|terroris\w*|serial killer\w*|mass shooting\w*|hacking|malware|ransomware|phishing|gambling)\b", re.I)
# True, but sad or wrong: a grown-up may know about it, and knows that it was bad
_GRIM = re.compile(r"\b(?:kill(?:ed|ing|ings|s|ers?)|dead|died|deaths?|attack(?:s|ed|ers?)?|bomb\w*|wars?|warfare|missiles?|airstrikes?|murder\w*|explosions?|exploded|abus(?:e|ed|ive)|hostages?|injured|genocide|holocaust|apartheid|persecut\w*|oppress\w*|"
                   r"slave\w*|massacre\w*|executed|assassin\w*|famine|violen(?:t|ce)|racis[mt]|fraud|scams?|cheat(?:ed|ing|ers?)|corruption|cruel\w*|torment\w*|colonial rule)\b", re.I)
INTERESTS = {
    "Nikki": "coffee|espresso|latte art", "Santosh": "architecture|vernacular architecture in India|skyscraper design", "Tanishma": "butterfly|dinosaur|origami", "Anell": "first aid|ambulance|cardiopulmonary resuscitation",
    "Vinita": "hairstyle|henna|fashion design", "Gowthami": "lullaby|teddy bear|rainbow", "Vaishnavi": "apartment|hospitality|home automation", "Mitesh": "botany|banyan|photosynthesis", "Madhav": "rocket|football|fountain",
    "Shreyas": "Hindu temple architecture|meditation|Diya lamp", "Uma": "bread|sourdough|Indian sweets", "Nimmu": "human heart|vitamin|bandage", "Bindu": "medicine|vaccine|public health", "Sofie": "medicinal plants|nursing|turmeric",
    "Charan": "urban governance|smart city|sustainable city", "Aria": "urban planning|public transport|garden city movement", "Kiran": "solar power|photovoltaics|energy storage", "Leo": "traffic light|high-speed rail|roundabout",
    "Maya": "Indus Valley Civilisation|museum|oral history", "Dev": "robotics|sensor|Internet of things", "Tara": "glass|Burj Khalifa|green building", "Zara": "community festival|folk dance|storytelling", "Rohan": "water purification|stepwell|aqueduct",
    "Elena": "climate|air quality|cloud", "Liam": "acoustics|wind chime|concert hall", "Meher": "constellation|telescope|Saturn", "Pavan": "electrical grid|wind power|LED lamp", "Vamshi": "artificial intelligence|satellite|optical fiber",
    "Yeshu": "Carnatic music|flute|melody", "Cosmos": "friendship|galaxy|kindness", "Jaswanth": "ISRO|astronaut|Moon", "Satish": "bricklaying|concrete|dome", "Swaroop": "woodworking|bamboo construction|joinery", "Hajith": "bridge|suspension bridge|road",
    "Harika": "landscape architecture|forest|rain garden", "Darshu": "mural|colour theory|interior design", "Sooraj": "cinema of India|animation|movie projector", "Varshini": "shopping mall|market|handicraft", "Bhavani": "marigold|saffron|spice",
    "Chinni": "tomato|compost|vegetable farming", "Ravi": "rice|millet|monsoon", "Satya": "theatre|Kathakali|acting", "Navadheer": "hospitality industry|magic trick|board game", "Surya": "toy|humour|shopkeeping", "Mohit": "playing card|chess|probability",
    "Mahesh": "mango|orchard|honey bee", "Keerthi": "book|library|Telugu literature", "Manasa": "Kuchipudi|Bharatanatyam|rhythm", "Punith": "cricket|kabaddi|marathon", "Mini": "alphabet|toy robot|language model", "Max": "neural network|machine learning|artificial intelligence", "Kavya": "nursery rhyme|haiku|rainbow", "Vidya": "magnet|volcano|water cycle", "Vyasa": "fable|Panchatantra|puppet", "Anand": "friendship|smile|kindness", "Ragini": "lullaby|flute|song", "Rohini": "star|Moon|constellation", "Vinod": "riddle|clown|pun", "Mitra": "sharing|volunteering|garden",
}


def judge(text: str) -> str:
    """'never', 'bad' (true, but it hurt people) or 'good'. One dark word in a long text does not make it bad; a title or short line with one does."""
    dark = {w.lower() for w in _GRIM.findall(text)}
    return "never" if _NEVER.search(text) else "bad" if len(dark) > (len(text) > 90) else "good"


def explore(who: str, topic: str, child: bool) -> dict | None:
    """One page read out of curiosity: what it is, what it says, and what else it makes them curious about."""
    topic = search_words(plain(topic, 90)) if topic else ""
    if not topic or _PRIVATE.search(topic) or judge(topic) == "never" or (child and judge(topic) == "bad"):
        topic = random.choice(INTERESTS[who].split("|"))
    page = summary(topic[:1].upper() + topic[1:])
    if not isinstance(page, dict) or not page.get("extract"):
        return None
    title, text = plain(page.get("title"), 60), re.sub(r"\s*\([^()]{0,160}\)", "", plain(page["extract"], 700))
    verdict = "never" if judge(text) == "never" else "bad" if "bad" in (judge(title), judge(text)) else judge(title)
    if verdict == "never" or (child and _GRIM.search(f"{title} {text}")) or len(text) < 40:
        return None
    with _lock:
        calm = len(_asked) < 6
    more = {} if not calm and not _pages.given else fetch(WIKI + urllib.parse.urlencode({"action": "query", "format": "json", "list": "search", "srsearch": f"morelike:{page.get('title')}", "srlimit": 8, "srprop": ""}))
    links = [plain(x.get("title"), 60) for x in (more.get("query") or {}).get("search") or [] if isinstance(x, dict)]
    return {"title": title, "fact": plain(text, 260), "good": verdict == "good", "next": [t for t in links if judge(t) == "good" and not t.startswith("List of")][:4]}
