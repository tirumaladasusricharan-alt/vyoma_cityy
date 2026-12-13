# Vyoma City 3D

**Live Demo:** https://vyoma-cityy.onrender.com/

Phone link: https://vyoma-cityy.onrender.com/?gfx=info

An interactive 3D living-city & planetary simulation built with **Three.js** and a lightweight **Python REST API** (`vyoma_server.py`), created by **Tirumaladasu Sri Charan**.

## Features
- **30 Unique Citizens (First Names Only):** Live sidebar roster showing each citizen's name, job designation, and real-time activity (`Café`, `Medical Clinic`, `Salon`, `Temples`, `Skyscraper Lobbies`, `Construction Site`, and `Parks`), plus **Cosmos** as an AI companion.
- **Walkable Architectural Interiors:** Step directly inside the Café, Medical Clinic, Salon, Skyscraper Lobbies, Temples (with framed Lord Krishna portraits & glowing diya), and Pyramid using 1-click indoor buttons or `WASD` / D-pad controls.
- **Real-Time Day/Night Cycle & Space View:** Synced to the user's real-world local clock (`Date` & `Time` in HUD) with daytime Sun & flying birds, nighttime Moon, stars, streetlamps, and a **Deep Space / Orbit** view showing the 3D Sun and Vyoma City glowing on the night side.
- **Creator Monument & Living Ecology:** Custom 3D Creator statue in the Central Plaza, 3 animated glowing fountains, domestic & wild animals (`Dogs`, `Cats`, `Cows`, `Sheep`, `Deer`, `Birds`), and breathable Earth habitat telemetry (`21% O₂`, `0.04% CO₂`, `pH 7.4`).
- **Dual-Box AI Dialogue & Voice:**
  - **Main Chat (`#chatHistory`):** Direct conversations with individual or paired citizens (side-by-side formation) via Groq (`openai/gpt-oss-120b`), local Ollama fallback, and Cosmos's `en-US-AriaNeural` Edge-TTS voice.
  - **Agent-to-Agent Chat (`#agentChatter`):** Dedicated live feed for citizen-to-citizen conversations across varied topics.

- **Self-Thinking Citizens (`mind.js`, `citizen_mind.py`):** With an AI key set, citizens answer any question, talk to each other, and decide for themselves what to build in Vyoma, while living through their own working day. New towns (with the creator's statue and protected nature) come only when the population grows: one per 10 citizens beyond 31. They refuse harmful requests and can only act inside Vyoma. This is AI reasoning in character, not consciousness; without a key they use simple scripted lines, shown as "simple mode". They walk over to you only when called by name.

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
