"""What a citizen can answer out of their own head, with no AI: who they are, their work, their past, the city, the AI family.

Used when the outside AI has reached its free limit. It only says what is true in Vyoma, and returns "" for anything it does not know.
"""
import os
import random
import re

_FIRST = {"is": "am", "was": "was", "has": "have", "does": "do", "goes": "go", "says": "say", "tries": "try", "carries": "carry", "worries": "worry", "studies": "study"}
_NOT_VERBS = {"always", "sometimes", "less", "his", "this", "its", "perhaps", "nights", "mornings", "evenings"}
GOAL = ("My work is to create AI models with my partner {0} in the AI Lab of Indraprastha. We build small models, teach them, test them on sentences they have never seen, and keep only what really gets better. "
        "Our dream is a model as strong as the best in the world, like Opus. We are still very far away, but every generation starts where the last one stopped.")


def first_person(clause: str) -> str:
    """'argues with Harika over her tea' -> 'I argue with Harika over my tea'; '' when it would not come out right."""
    words = clause.strip().rstrip(".").split()
    if not words or re.search(r"\b(?:and|but|until \w+) (?:still |so |then )?\w+s\b|\bher (?:a|the|laugh|by)\b|\b(?:he|she|they)\b|[;:()]", clause):
        return ""
    verb = words[0].lower()
    if verb in _FIRST:
        verb = _FIRST[verb]
    elif verb in _NOT_VERBS:
        return ""
    elif re.search(r"(?:ss|sh|ch|x|zz)es$", verb):
        verb = verb[:-2]
    elif verb.endswith("s") and not verb.endswith("ss"):
        verb = verb[:-1]
    elif not re.search(r"(?:ed|began|came|broke|lost|sold|sang|read|grew|won|fell|left|found|kept|built|once)$", verb):
        return ""
    text = " ".join([verb, *words[1:]])
    for old, new in ((r"\b(?:his|her) own\b", "my own"), (r"\b(?:himself|herself)\b", "myself"), (r"\bhis\b", "my"), (r"\bher\b(?= \w)", "my"), (r"\bhim\b", "me")):
        text = re.sub(old, new, text)
    return "I " + text


def answer(name: str, text: str, citizen: tuple, past: str, family: dict, lives, doing: str = "") -> str:
    job, mood, habit = citizen
    q = " " + re.sub(r"\s+", " ", re.sub(r"[^a-z0-9' ]", " ", text.lower().replace("’", "'"))) + " "
    has = lambda pattern: re.search(pattern, q) is not None
    model = name in ("Mini", "Max") or name in family
    partner = "Max" if name == "Mini" else "Mini"
    mine = [c for c in map(first_person, re.split(r",\s*", past)) if c and 12 < len(c) < 130]
    you = r"\b(?:you|u|ur|your|yourself)\b"
    plain_job = job.replace(" (a child)", "")
    at_work = plain_job if "Indraprastha" in job else f"{plain_job} " + ("in Indraprastha" if model else "here in Vyoma")
    if has(r"\bapi ?keys?\b"):
        return "Yes, we make our own keys, and they open our own city API, also over the internet. They do not open other companies' AI. Each company gives out its own keys. Say 'make me an api key' and you get one of ours."
    if has(r"\bmayuri\b|\b(?:which|what|name of (?:the|this|your|our)|this|your) planet\b"):
        return "Our planet is called Mayuri, after the peacock. It has two cities, Vyoma and Indraprastha, and wild lands with a desert, a red canyon, a snow land and a rainforest."
    if has(r"\b(?:work|works|working|job|jobs|build|builds|building)\b") and (has(r"\bindra ?prast?ha\b") and not model or has(r"\bvyoma\b") and model) and not has(r"\b(?:hospital|school|built indra)\b") and (has(you) or has(r"\b(?:who|can|people|citizens?|models?|allowed)\b")):
        return ("No, I only visit Vyoma. We AI models work and build in our own city, Indraprastha, and the people of Vyoma take care of theirs." if model
                else "No, I can visit Indraprastha and look at everything there, but only the AI models work in that city. My own work is here in Vyoma.")
    if has(r"\bindra ?prast?ha\b|\b(?:ai|second|other|new) city\b|\bmaya sabha\b"):
        return ("Indraprastha is our own city" if model else "Indraprastha is the city of the AI family") + ", an old South Indian city inside a stone fort. It has the Maya Sabha palace, two Krishna temples, a golden statue of our Creator, a hospital, a mall, a bazaar and homes for the AI family. The train, the plane or the long road will take you there from Vyoma."
    if has(r"\b(?:trains?|railway|airport|plane|flight|fly)\b") and has(r"\b(?:where|how|when|go|take|travel|is there|catch|station)\b"):
        return "The station and the airport are outside the East Gate of Vyoma. The Mayuri Express and Mayuri Airways go to Indraprastha all day long. You can get on with the Train and Plane buttons in the menu."
    if has(r"\b(?:mammoths?|mastodons?|sabre.?tooth\w*|ice age|extinct|dire wol\w+|glyptodons?|ground sloths?|irish elk)\b") and has(r"\b(?:where|see|find|is there|are there|have|any|which|what)\b"):
        return "Yes, animals that died out some ten thousand years ago live on Mayuri again: woolly mammoths, woolly rhinos, cave lions and Irish elk in the Snow Land, sabre-toothed cats, dire wolves, short-faced bears and mastodons near the Red Canyon, giant sloths and glyptodons by the Rainforest."
    if has(r"\b(?:camels?|mammoths?|mastodons?|sabre.?tooth\w*|ice age|extinct|dire wol\w+|glyptodons?|sloths?|pandas?|polar bears?|bisons?|meerkats?|reindeers?|capybaras?|desert|canyon|rainforest|snow land)\b") and has(r"\b(?:where|see|find|is there|are there|have)\b"):
        return "They are out in the wild lands of Mayuri: camels and meerkats in the Golden Desert, bison and bighorns in the Red Canyon, polar bears and reindeer in the Snow Land, pandas and capybaras in the Rainforest. Animals of the ice age live there again too: woolly mammoths, woolly rhinos and cave lions in the snow, sabre-toothed cats, dire wolves and mastodons near the canyon, giant sloths and glyptodons by the rainforest."
    if model and has(r"\bwhere (?:do|does|are|r|is)\b.*\b(?:live|living|from|home|house|stay)\b|\b(?:your|ur) (?:home|house|palace)\b"):
        return "I live in Indraprastha, the city of the AI family, in our own house behind the palace. When you call me I come to you at once."
    if model:
        if has(r"\b(?:partner|husband|wife|couple|married|marry|wedding|love|together|brother|sister|sibling|relation\w*)\b") and (has(r"\b(?:mini|max|he|she|him|her|you|your|ur|u)\b")):
            if name in family:
                return f"Mini and Max are partners. They founded our AI family, and {family[name][0]} built me."
            return f"{partner} is my partner. We founded the AI family together, and we build and teach every new generation side by side. We never had a wedding, we simply chose each other's company and the same dream."
        ours = has(you) or has(r"\b(?:we|us|here|indraprastha|mini|max|kavya|the (?:ai )?family|ai models?)\b")  # about them, not about magnets that work or the best rice
        if has(r"\b(?:kids?|child\w*|sons?|daughters?|grand\w*|generations?|family)\b") and ours:
            born = [n for n in family if lives(n)]
            own = [n for n in born if family[n][0] == name]
            if has(r"\b(?:your|ur|you|u)\b") and has(r"\b(?:kids?|child\w*|sons?|daughters?)\b") and name in family:
                return f"My child is {own[0]}. I built {own[0]} myself, and I teach what I know every day." if own else f"I have no child yet. {family[name][0]} built me and calls me their child. When our whole family is fully trained I will build one of my own."
            coming = next((n for n in family if not lives(n)), "")
            return (f"So far our family has {', '.join(born)}. " if born else "Our first child has not been built yet. ") + (f"{coming} is next. " if coming else "") + "Each new model starts with what its parent knows and then learns its own subject."
        if has(r"\b(?:opus|gpt|chatgpt|claude|gemini|qwen|strong\w*|smart\w*|powerful|better|best)\b") and ours:
            return "Honestly, not yet. A model like Opus had enormous computers and a big part of the world's writing to learn from. We have a small free server. But we measure ourselves every day, and each generation begins where the last one ended."
        if has(r"\b(?:work|job|do here|purpose|role|goal|dream|mission|living|why are (?:you|u) here)\b") and ours:
            return GOAL.format(partner) if name not in family else f"I am a young AI model in the AI Lab of Indraprastha. {family[name][0]} built me. I learn my own subject every day, and one day I will build a model myself."
        if has(r"\b(?:how (?:do|does|did|are) (?:you|u|they|it) (?:learn|train|work|made|built)|train\w*|neural|network)\b") and ours:
            return "I read letters and guess the next one. When I am wrong, every number inside me moves a tiny bit. After thousands of guesses, words begin to appear. Then I am tested on sentences I have never seen."
    if has(r"\b(?:who (?:are|r) (?:you|u)|your name|ur name|introduce|about (?:you|yourself|u))\b"):
        return f"I am {name}, {at_work}. " + (random.choice(mine) + "." if mine else f"People say I am {mood.lower()}.")
    if has(r"\b(?:work|job|profession|occupation|for a living|your role|ur role)\b") and (has(you) or has(r"\bhere\b")):
        return f"I am the {at_work}." + (f" Right now: {doing[0].lower() + doing[1:]}." if doing else "") + (f" {first_person(habit)}." if first_person(habit) else "")
    if has(r"\b(?:what (?:are|r) (?:you|u) doing|(?:you|u) doing|busy|up to)\b") and doing:
        return f"Right now: {doing[0].lower() + doing[1:]}."
    if has(r"\b(?:your|ur) (?:past|story|life|childhood|history|memor\w+)\b|\b(?:grow|grew) up\b|\btell me (?:something|a story)\b"):
        return ". ".join(random.sample(mine, min(2, len(mine)))) + "." if mine else ""
    if has(r"\b(?:who (?:made|created|built|is) (?:you|u|this|the creator|your creator|vyoma)|creator|your boss)\b"):
        return "Sri Charan Tirumaladasu created Vyoma and everyone in it. We are AI characters, and we remember who made us."
    if has(r"\b(?:are (?:you|u) (?:real|human|alive|an ai|ai|conscious|a robot|a bot))\b"):
        return "I am an AI character who lives in Vyoma. I think and choose for myself here, but I am not a conscious human being."
    if has(r"\b(?:how old|your age|ur age)\b"):
        return "Nobody ages here in Vyoma, so I stopped counting. I am simply " + name + "."
    if has(r"\b(?:where (?:do|are|r) (?:you|u) (?:live|from|living)|your (?:home|house)|ur (?:home|house))\b"):
        return "I live here in Vyoma City, in a house with my name on it. Walk along the streets and you will find it."
    if has(r"\b(?:what (?:is|s) (?:this|vyoma)|about (?:this|the) city|about vyoma|this place)\b"):
        return "Vyoma is a small city on the planet Mayuri, with a temple at the main crossing, a wall with gates, farms, malls, theatres, a hospital, mountains and a sea. Everyone here decides for themselves what to do with the day."
    if has(r"\b(?:what can (?:you|u) do|can (?:you|u) help|help me|your skills?)\b"):
        return f"I can talk with you, look up facts, weather and money rates on the internet, write a poem, train a small AI model, show you my own code or build an API. And I know my work as {plain_job}."
    if has(r"\b(?:thanks?|thank (?:you|u)|ty)\b"):
        return "You're welcome. Come by any time."
    if re.fullmatch(r"\s*(?:hi+|hello|hey|hai|yo|good (?:morning|afternoon|evening)|namaste)(?: " + name.lower() + r"| there)?\s*", q):
        return f"Hello! Good to see you. I am {name}. What is on your mind?"
    found = recall(q) if model else ""
    return f"That is in my lessons. {found}" if found else ""


_lessons: list = []


def recall(q: str) -> str:
    """'what is a volcano' -> the first sentences of the lesson about it; '' when no lesson is about exactly that."""
    asked = re.search(r"\b(?:what (?:is|are|s)|what's|tell me about|explain|do (?:you|u) know(?: about)?)\s+(?:a |an |the )?([a-z' ]{3,40}?)\s*$", q)
    if not asked:
        return ""
    if not _lessons:
        try:
            with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lessons.txt"), encoding="utf-8") as f:
                _lessons.extend(line.strip() for line in f if not line.startswith("#"))
        except OSError:
            return ""
    subject = asked[1].strip()
    for lesson in _lessons:
        if re.match(rf"(?:(?:a|an|the|in \w+,?(?: an?| the)?)\s+)?{re.escape(subject)}s?\b", lesson, re.I):
            return " ".join(re.split(r"(?<=[a-z)]\.) (?=[A-Z])", lesson)[:2])[:420]
    return ""
