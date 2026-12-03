# LeadQuest – Škoda Leadership Journey

A gamified onboarding platform for new leaders at Škoda Auto (42 Prague × Škoda hackathon, 3–4 Dec 2026).

**Learn it. Experience it. Master it.** New leaders explore ten topics organised in **depths**. Short missions (articles, narrated video lessons, podcasts, quizzes, reflections, discovery tasks, AI activities and real-life missions) build three leadership **resources** – Reputation, Budget and Productivity – which they carry into branching **workplace simulations** in an isometric office, followed by an **AI coaching review**.

## Game rules (resources & depths)

- **Depths:** 1 Foundations → 2 Leading people → 3 Running the team → 4 Growing the team. Everything in an unlocked depth is open in any order. Passing a simulation of a depth opens the next one – the deeper you go, the more topics you can choose from.
- **Resources:** every mission shows what it gives (e.g. *+6 Budget, +3 Productivity*). Gains = base points × the depth multiplier (×1, ×1.5, ×2, ×2.5). Each depth has a cap (35 %, 60 %, 80 %, 100 %), so early modules can only take you so far.
- **Targeting:** the dashboard shows which resource you are short of for the next simulation and the quickest boost; the map can highlight missions by resource.
- **Simulations:** need minimum resources plus 2 lessons from their topic. They start from your real resources; your decisions move them. Pass → you keep the result. Fail → you lose 10 % of each resource (never below the entry requirement, so nobody gets stuck).
- Everything is configurable: `depths` and per-mission `gives` in `config/journeys/*.json`, `requires` / `minMissions` / `pass` in `config/simulations/*.json`, start values and penalty in `config/settings.json` – or in the admin (*Depths & caps*, mission editor).

## Team & members

- Team: TODO
- Members: TODO

## Prerequisites

- Python **3.10+** (standard library only – no Python packages to install)
- Node.js **20.19+ or 22.12+** and npm (React + Vite frontend)
- A modern browser (Chrome, Edge, Firefox, Safari)
- Optional: an LLM API key (Anthropic or any OpenAI-compatible API)

## Setup

```sh
cp .env.example .env        # or: make setup
```

Download the Slack files into `data/raw/` **unchanged** (the `Onboarding - *.pptx` decks and `Commentary - *.docx` narration scripts). File names may keep any prefixes; decks and commentaries are paired by topic name.

Use synthetic or mock data only. Keep secrets in `.env`, never in Git.

## Run pipeline

```sh
make ingest
```

`pipelines/ingest.py` reads every `.pptx` and `.docx` in `data/raw/` (stdlib zip + XML parsing), pairs each deck with its commentary, and writes `data/processed/lessons.json`: slides with titles, bullet points, narration paragraphs and timecodes. Files that are not lessons (e.g. the hackathon intro deck) are skipped and listed. Do not edit generated data by hand.

## Run app (React + Vite)

Install frontend dependencies once from the repository root:

```sh
npm install
```

Start the API and frontend in two terminals:

```sh
# Terminal 1
make run
# Terminal 2
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` requests to Python on port 8000. Admin is at `http://localhost:5173/#/admin`. To use another backend address, set `LEADQUEST_API` when starting Vite.

For a single-server demo, run `npm run build`, then restart `make run`. Python serves `frontend/dist` automatically at port 8000. If there is no build, Python serves the preserved original frontend instead.

### Frontend migration

- `frontend/src/main.jsx`: React application shell, hash routing, navigation, profile and notifications.
- `frontend/src/Dashboard.jsx`: React dashboard using the existing XP, progression and resource calculations.
- `frontend/src/Mentor.jsx`: React chat interface using the existing mentor API.
- `frontend/src/shared.jsx` and `brand.css`: reusable UI components and brand styling.
- `LegacyView` hosts the existing imperative journey graph, missions, onboarding, simulation, review, resources, achievements, settings and admin engines. Their event handling and configuration stay intact. These are **not yet rewritten in JSX**.
- The existing `src/web/js/state.js`, translations, JSON content, API and data ingestion remain the shared source of truth.
- Brand colors: Emerald `#0E3A2F`, Electric `#78FAAE`. The official wordmark is loaded from Škoda Storyboard with a text fallback. The proprietary Flow components and Škoda Next font are not bundled. The official references are in `docs/design-references.md`.

Dependency versions are pinned in `package.json`; generate and commit `package-lock.json` with `npm install` in a network-enabled environment.

### Learner / admin URLs


- URL: **http://localhost:5173** in Vite development; **http://localhost:8000** for a built single-server demo.
- Learner: no login needed (login is out of scope for the prototype) – the first visit starts the onboarding questionnaire and guided tour. Progress is stored in the browser.
- Admin (HR / learning admins): **http://localhost:5173/#/admin** (or port 8000 for a built demo), test login **`admin` / `changeme`** (from `APP_ADMIN_USER` / `APP_ADMIN_PASSWORD` in `.env`).
- Demo shortcut: *Settings → Demo tools* jumps ahead (depth 1 lessons done → first simulation ready, or depth 1 passed + depth 2 lessons done → "The Difficult Conversation").

### AI

Set `LLM_API_KEY` in `.env` to use a real model for the AI Mentor chat and the post-simulation review (Anthropic keys are auto-detected; set `LLM_PROVIDER=openai` and `LLM_BASE_URL` for OpenAI-compatible APIs). Without a key – or if a call fails – the app falls back to offline logic: keyword retrieval over the lessons for the mentor, and scenario-authored feedback for the review. Prompts live in `config/prompts/`.

## Demo flow (for the pitch)

1. Questionnaire (experience, per-area skill level, department, priorities, learning format) → personalised focus topics and side missions.
2. Guided tour of all pages.
3. **Command Center** → resources vs. the next simulation's requirements → *Continue* (picks the lesson that boosts what you lack) → XP + resource reward animation, level-ups, badges.
4. **My Journey**: depth bands with topic islands (pan, zoom, overview, minimap; mobile: vertical path). *Target a resource* highlights missions that give it. Click any node for gains, requirements and lock reasons.
5. **Simulation**: briefing → isometric office, indicators (Reputation / Budget / Productivity), inbox, policy drawer, optional investigations, branching decisions with consequences.
6. **AI review**: competency radar, decision timeline, strengths, areas to develop, alternative approaches, recommended lessons, retry without losing progress → next topic unlocks with an animation on the map.
7. **Admin**: drag-and-drop mission ordering, mission/topic editor (EN + CZ fields, prerequisites, XP, draft/publish), new journeys, simulation JSON editor with validator, XP settings, analytics, *Preview as learner*.

## Architecture

```
data/raw/ (Slack files) ──make ingest──▶ data/processed/lessons.json ─┐
config/journeys/*.json   (topics, missions, quizzes…)  ───────────────┼─▶ src/server.py ──▶ browser SPA (src/web)
config/simulations/*.json (branching scenarios)        ───────────────┤      │  stdlib HTTP + JSON API
config/settings.json      (XP, levels, ranks, badges)  ───────────────┘      ├─ src/ai.py   LLM or offline fallback
                                                                             ├─ src/store.py drafts/published in data/app/
                                                                             └─ src/analytics.py demo cohort + live events
```

- **Content is configuration, not code.** Journeys, topics, missions, quizzes, simulations and XP rules are JSON in `config/`. Admin edits are saved as drafts in `data/app/store.json` and only reach learners after *Publish*. `make reset` returns to the seed config.
- **Lessons come from the provided material.** Video lessons are generated slide players from the decks, narrated with the browser's speech synthesis from the official commentary (subtitles + transcript always available); audio lessons are podcasts with a synced transcript.
- **Journey rules:** see *Game rules* above. Optional side missions are recommended by the questionnaire. Essential policies, safety info and contacts in the library are always open.
- **Frontend:** React + Vite (`frontend/`) with preserved vanilla view engines (`src/web/js`). Czech/English UI (`i18n.js`); content fields are `{en, cs}` and fall back to English with an "EN" marker.

## Known limitations

- No learner authentication; progress is per browser (localStorage). Admin tokens are in-memory (re-login after a server restart).
- The provided lesson material is English only, so lesson narration/transcripts are English in both UI languages; Czech is provided for UI, journey structure, quizzes and simulation framing.
- Narration quality depends on the browser's built-in voices.
- Three simulations are authored (one gate per depth 1–3); depth 4 has none yet. New scenarios can be added as JSON without code changes.
- Progress saved by the previous version (before resources) is not migrated – the browser starts fresh.
- Analytics combine a fixed fictional cohort with live anonymous events from this server.
- Internal systems (Škoda Space, ŠkoPilot, eAbsence, SuccessFactors) are referenced, not integrated. All people, contacts and numbers are fictional.

## Working with Git

- Commit and push regularly. Before committing, use `git status` and `git diff` – check for secrets, raw data and generated files.
- `data/raw/*`, `data/processed/*`, `data/app/` and `.env` are ignored.

## Submission

The last commit before Friday 4 December 2026 at 10:30 counts. Make the repository public or add the organizers as collaborators. Before submission, clone into an empty folder and follow this README.
