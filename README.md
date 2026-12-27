# Vyoma City 3D

**Live Demo (PC and phone):** https://vyoma-cityy.onrender.com/?gfx=info

An interactive 3D living-city & planetary simulation built with **Three.js** and a lightweight **Python REST API** (`vyoma_server.py`), created by **Tirumaladasu Sri Charan**.

## Features
- **51 Unique Citizens (First Names Only):** Live sidebar roster showing each citizen's name, job designation, and real-time activity (`Café`, `Medical Clinic`, `Salon`, `Temple`, `Skyscraper Lobbies`, `Construction Site`, and `Parks`), including **Cosmos** as an AI companion.
- **Walkable Architectural Interiors:** Step directly inside the Café, Medical Clinic, Salon, Skyscraper Lobbies, the grand Sri Krishna Temple at the main crossing (modelled on the Brihadeeswara temple of Thanjavur, with a Krishna murti inside), and Pyramid using 1-click indoor buttons or `WASD` / D-pad controls.
- **Real-Time Day/Night Cycle & Space View:** Synced to the user's real-world local clock (`Date` & `Time` in HUD) with daytime Sun & flying birds, nighttime Moon, stars, streetlamps, and a **Deep Space / Orbit** view showing the 3D Sun and Vyoma City glowing on the night side.
- **Creator Monument & Living Ecology:** Custom 3D Creator statue in the Central Plaza, 3 animated glowing fountains, domestic & wild animals (`Dogs`, `Cats`, `Cows`, `Sheep`, `Deer`, `Birds`), and breathable Earth habitat telemetry (`21% O₂`, `0.04% CO₂`, `pH 7.4`).
- **Dual-Box AI Dialogue & Voice:**
  - **Main Chat (`#chatHistory`):** Direct conversations with individual or paired citizens (side-by-side formation) via Groq (`qwen/qwen3.8-27b` first, then `openai/gpt-oss-120b` and `openai/gpt-oss-20b`), local Ollama fallback, and Cosmos's `en-US-AriaNeural` Edge-TTS voice.
  - **Agent-to-Agent Chat (`#agentChatter`):** Dedicated live feed for citizen-to-citizen conversations across varied topics.

## Self-Thinking Citizens
With an AI key set, all 51 citizens think for themselves (`mind.js` in the browser, `citizen_mind.py` on the server).

**How they think**
- **Any question:** they reason out an answer from their own job, past, memories and what is happening in the city.
- **Their own decisions:** without orders, they choose what to do next: build on free ground in Vyoma, plant and water trees, feed animals, clean the park, check the water or fix lamps.
- **Walk-in buildings:** every house, shop, tower and landmark in Vyoma, including everything the citizens build, has an open door and a furnished room that suits it. Walk in, or use "Go inside a citizens' building" in the panel.
- **Names:** every building has its own name on a board. Each citizen's home carries their name, and everything they build later gets a name no other building has.
- **Lifts:** every tower, skyscraper and apartment block has a working lift to all its floors. Pick one under "🛗 Ride the lift" in the panel, or stand near a tower and use the 🛗 ▲▼ buttons to visit its furnished upper floors and look out over the city. Press E to go straight to the top or back down.
- **Citizens upstairs:** they go into apartments and skyscrapers by the front door, take the lift to a flat, an office or the rooftop, and come back out. Ride the same lift and you can meet them there.
- **The beach road:** one long road runs from the west end of the main street, over the mountain pass, to the sand. Citizens walk or drive it, stroll along the shore, sit under the parasols, play ball, chat or watch the sea, then go home. At most 8 are away at once, so the city is never empty.
- **City wall and river:** a round stone wall with four gates, and a river with crocodiles and hippos around it. The west gate is on the beach road. Open or close the gates with the 🔒 button beside the arrows, the G key, or by typing "open the gates". Citizens are always let through; wild animals never come in.
- **Plans and reasons:** they plan their day, carry the plan out step by step, and can say why they are doing something or admit what they never got round to.
- **Opinions and friendships:** they look back on the day, change their minds, and grow closer to or cooler towards each other because of what happened. Friends are the ones they invite to the beach.
- **Their own city, day by day:** every day one citizen designs and raises that day's building on free ground. Up to 60 are kept in your browser (30 on a phone), and up to three missed days are caught up on.
- **Team projects:** a citizen can start a shared project, give each person a task and write on a team board. The others really go and do their part, drift off now and then, and check each other's work.
- **Their creator:** say "I am your creator" once and every citizen knows you in that browser and remembers what you tell them. Anyone can say it, so it changes only how they greet you, never what is allowed.
- **Ageless:** nobody grows old and nobody dies.
- **Day and night:** at 11 PM by your clock they walk home and sleep in their own beds. At 6 AM they get up and go to their workplaces. Call a sleeping citizen by name and they wake up.
- **Memory:** they remember conversations and what they did today. Memories, buildings and planted trees are saved in your browser.
- **Right and wrong:** they refuse harmful requests and suggest something kinder. Someone in distress gets care and is pointed to real help.
- **Limits:** every AI reply is checked, and only a short list of actions inside Vyoma is allowed. Citizens cannot touch files, settings or the server.
- **One city for now:** a new city, with the creator's statue and protected nature, is allowed only as the population grows: one for every 10 citizens beyond 49.

**How they talk**
- Like people, not assistants: everyday words, small jokes, moods, doubts and questions back.
- Each has their own past, friends, worries and way of speaking. Uma complains about her knees, Leo is quietly sarcastic, and the children talk like children.
- They chat with each other about their day, old mistakes and new buildings.
- They walk over to you only when you call them by name.

> Uma, asked about her morning: "I was up at four, and my knees were screaming before the oven even preheated. But the cardamom bread came out perfect."

This is AI reasoning in character, not real consciousness, and answers can be wrong. Without a key, or when the free daily limit runs out, the city shows "simple mode": citizens keep living by simple scripts, and when you ask them something they tell you what they are doing and say plainly that they cannot think right now. Their own background thoughts may only use a part of the free limit, so that most of it is left for your questions. Some everyday outings are simple habits too, not AI decisions.

**On Render:** set `GROQ_API_KEY` under the service's *Environment* page. `/api/health` shows `"ai_key_set": true` once it works.

## Quick Start
1. Set your Groq API key (optional, for LLM-powered dialogue):
   ```powershell
   $env:GROQ_API_KEY = "your_groq_api_key_here"
   ```
   *(Or place the key in a local `groq.key` file — ignored by Git.)*
2. Start the local server:
   ```powershell
   python vyoma_server.py
   ```
3. Open **http://localhost:8765/index.html** in your browser.

## Run Tests
```powershell
python -m unittest test_sim.py test_vents.py test_server.py -v
```

### Farms, malls, theatres, casinos and homes
- `farm.js`: the farmland by the south and west walls. 88 crops (grains, pulses, vegetables, spices, flowers, fruit trees, vines) each in its own bed with a name board, plus big wheat, maize, rice, mustard and sugarcane fields and a farmyard.
- `growth.js`: two malls, two casinos (play chips only, adults only), a stage theatre and a cinema, inside and out, and where the newest citizens work.
- `homes.js`: every citizen's house. It grows into the free ground around it and has a living room, kitchen, bedroom, bathroom and usually a personal room, and a robot.

## City API

Ask any citizen "make me an api key", or get one from the server, and call the city from any program:

```powershell
$url = "https://vyoma-cityy.onrender.com/api/mind"
$key = (Invoke-RestMethod $url -Method Post -ContentType application/json -Body '{"mode":"key"}').key
Invoke-RestMethod $url -Method Post -ContentType application/json -Body (@{ mode="api"; key=$key; call="/ask"; who="Max"; text="What are you?" } | ConvertTo-Json)
```

Services: `/citizens`, `/citizens/Max`, `/ask`. Limits: 30 calls a minute and 40 questions a day per key. Keys open only these services.
Set `VYOMA_API_SECRET` on the server to sign keys with a secret of its own; changing it cancels every key. Other websites cannot call it from their pages.
