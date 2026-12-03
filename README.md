# LeadQuest – Škoda Leadership Journey

A gamified onboarding platform for new leaders at Škoda Auto (42 Prague × Škoda hackathon, 3–4 Dec 2026).

**Learn it. Experience it. Master it.** New leaders explore ten topics organised in **depths**. Short missions (articles, narrated video lessons, podcasts, quizzes, reflections, discovery tasks, AI activities and real-life missions) build three leadership **resources** – Reputation, Budget and Productivity – which they carry into branching **workplace simulations** in an isometric office, followed by an **AI coaching review**.

## Game rules (resources & depths)

- **Depths:** 1 Foundations → 2 Leading people → 3 Running the team → 4 Growing the team. Everything in an unlocked depth is open in any order. Passing a simulation of a depth opens the next one – the deeper you go, the more topics you can choose from.
- **Resources:** every mission shows what it gives (e.g. *+6 Budget, +3 Productivity*). Gains = base points × the depth multiplier (×1, ×1.5, ×2, ×2.5). Each depth has a cap (35 %, 60 %, 80 %, 100 %), so early modules can only take you so far.
- **Targeting:** the dashboard shows which resource you are short of for the next simulation and the quickest boost; the map can highlight missions by resource.
- **Simulations:** the current simulation of every open depth – including the very first one – can be started at any time. `requires` in a simulation file is only a *recommendation*: the Continue button suggests lessons first while you are below it. Simulations start from your real resources; your decisions move them. Pass → you keep the result and the next depth opens. Fail → you lose 10 % of each resource and the simulation locks until you have **regained** what you had before the attempt.
- **Retakes:** completed lessons can be retaken for resources (50 % of the normal gain, no XP, once per lesson per day), so a learner who has already finished every lesson can always recover and retry.
- **Admin levels:** *Users & tasks → Set level* sets a learner's level (XP is set to that level's threshold) and can open a journey depth for experienced leaders (raising their resource cap).
- Common-space conversations live in `config/encounters.json`; streak, speed-bonus and pop-quiz settings in `config/settings.json`.
- Everything is configurable: `depths` and per-mission `gives` in `config/journeys/*.json`, `requires` / `pass` in `config/simulations/*.json` (per node: `timer` + `timeout` for pressured decisions; per choice: `mood` {character: happy|neutral|worried|sad|angry|surprised}, otherwise derived from how good the choice was; per line: `if` / `ifNot` flags, single or list), start values and penalty in `config/settings.json` – or in the admin (*Depths & caps*, mission editor).

## Team & members

- Team: TODO
- Members: TODO

## Prerequisites

- Python **3.10+** (standard library only – no packages to install)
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

## Run app

```sh
make run
```

- URL: **http://localhost:8000**
- Learner: sign in with **any username** (e.g. `alex`). The prototype uses no learner password. The first sign-in starts the questionnaire, character creator, and office tour. Progress is saved on the server per user and cached in the browser.
- Admin (HR / learning admins): **http://localhost:8000/#/admin**, test login **`admin` / `changeme`** (from `APP_ADMIN_USER` / `APP_ADMIN_PASSWORD` in `.env`).
- Demo shortcut: *Settings → Demo tools* jumps ahead (depth 1 lessons done → first simulation ready, or depth 1 passed + depth 2 lessons done → "The Difficult Conversation").

### Character and cosmetics

The character creator lets new learners choose a skin tone, hair, outfit, and starter accessories. Returning learners can open **Wardrobe** from the office or profile menu to customize their character and keep their current journey progress.

The wardrobe has All, Unlocked, and Locked filters. Select an item to preview it and see its unlock requirements. Level 5 earns the Trailhead Hoodie, the first completed mission earns the First Step Pin, and a 30-day streak earns the Dawnweaver Cape. Other items reward existing achievements, achievement collections, and simulation passes. Earned cosmetics and equipped appearance are saved per account. The server checks ownership when a learner equips an item and grants eligible rewards from saved progress on sign-in or sync.

Add items in `config/cosmetics.json` using an existing silhouette and palette or add a new silhouette in `src/web/js/character-art.js`. Unlock rules support `level`, `achievement`, `streak`, and `simulations`. Demo tools pause real cosmetic rewards for that account until *Reset progress*. Learners keep previously earned items when resetting journey progress.

Run `make check` to validate configuration and `python3 -m unittest discover -s tests` to check customization ownership, purchases, and persistence.

### My Office furniture

Open **Furniture** from My Office or its computer to preview and place furniture. Everyone starts with a basic set. The Ergonomic Mesh Chair unlocks at Level 2 and the Sit–Stand Desk at Level 5. More pieces unlock through Level 20 using the existing XP levels.

Furniture is cosmetic and free to place. Unlocked items and your layout stay with your account, including pieces available to you under the previous system. Set the required level for each piece with `personalLevel` in `config/office.json`.

### Company upgrades

Open **Company** from the office or its computer to see your installed equipment in six shared areas. In **Company upgrades**, use **Current** and **Preview** to compare the room and check the gain multipliers before you buy. Equipment cards show how much extra Budget you need for an unaffordable item. Switching between owned items is free.

The first ergonomic employee chair costs 7 Budget. A new learner starts at 5 and can earn 2 from *Your first 90 days as a leader*. A single premium investment costs up to 34, within the first depth's Budget cap of 35. The full premium company costs 301 Budget, compared with 133 base Budget across the configured missions before caps. Demo Budget stays in the demo journey.

Installed company equipment adds small increments to newly earned Productivity and Reputation. Fractional bonuses carry into whole points within the existing resource caps. Budget rewards and losses use the original rules.

Earlier purchases keep their original IDs, ownership, and installed bonuses. Each slot maps to its corresponding company area. Installed company equipment determines the gain multipliers.

`config/office.json` holds the areas, prices, starter equipment, styles, and bonus increments in thousandths. Company bonuses remain capped at ×1.100 for Productivity and ×1.075 for Reputation. The strongest Productivity setup reaches ×1.090 Productivity and ×1.069 Reputation. The full premium company reaches ×1.087 Productivity and ×1.071 Reputation.

### AI

Set `LLM_API_KEY` in `.env` to use a real model for the AI Mentor chat and the post-simulation review (Anthropic keys are auto-detected; set `LLM_PROVIDER=openai` and `LLM_BASE_URL` for OpenAI-compatible APIs). Without a key – or if a call fails – the app falls back to offline logic: keyword retrieval over the lessons for the mentor, and scenario-authored feedback for the review. Prompts live in `config/prompts/`.

## Demo flow (for the pitch)

0. **Office home**: the learner lands in an isometric office. Click the **computer** (lessons, journey, library, mentor…), **whiteboard** (next simulation), **bookshelf** (library), **trophies**, **calendar** (streak), **inbox** (HR tasks) or **Sprout** (AI mentor). The **door** leads to the **common space**: colleagues start conversations whose answers add or cost resources (once per colleague per day), and **pop quizzes** repeat questions from passed quizzes. The **Your work** side panel (toggle) shows the current lesson, HR tasks, streak, next simulation and the weekly leaderboard. **Menu view** switches to the classic screens at any time.
0. **Streaks & speed**: a daily streak (bonus XP each day, milestone rewards at 3/7/14/30 days) and a *Quick learner* +20 % XP bonus for finishing within the estimated time (not when rushing through in under 25 %). Both feed the **leaderboard** (weekly / all-time; fictional demo colleagues fill it; learners can appear anonymously).
0. **HR tasks**: admin → *Users & tasks* → pick learners, title, deadline, reward, penalty, optional linked lesson. The task appears in the learner's bell and side panel with a countdown; linked tasks complete automatically with the lesson; missed deadlines cost the configured resources.

1. One-screen questionnaire (name, experience, up to 3 focus topics, learning format, language) → starter character creator → personalised focus topics and side missions.
2. Guided tour of all pages.
3. **Command Center** → resources vs. the next simulation's requirements → *Continue* (picks the lesson that boosts what you lack) → XP + resource reward animation, level-ups, badges.
4. **My Journey**: depth bands with topic islands (pan, zoom, overview, minimap; mobile: vertical path). *Target a resource* highlights missions that give it. Click any node for gains, requirements and lock reasons.
5. **Simulation**: briefing → the camera flies from the whole office into the room where the conversation happens (*Overview* zooms back out). Lines appear as **speech bubbles over people's heads** (typed out) as well as in the dialogue panel; narration appears as a caption. After each decision, faces change (happy, neutral, worried, sad, angry, surprised) and stay changed in later scenes. The resource changes pop up over the person you are talking to (e.g. **+6 ❤**, **−4 💼**), with a green or red flash. Some moments are **timed**: if you hesitate, the situation decides for you; this can be turned off in *Settings*. Inbox, policy drawer and optional investigations are still there. The decisions per run are 7 for *Week One*, 9–11 for *The Difficult Conversation* (depending on your route) and 8 for *The January Vacation Puzzle*, with consequences that come back later: conditional lines and epilogues.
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
- **Frontend:** vanilla ES modules, no build step (`src/web/js`). Czech/English UI (`i18n.js`); content fields are `{en, cs}` and fall back to English with an "EN" marker.

## Known limitations

- Learner sign-in is username-only (no password) – fine for a demo, not for production. Admin tokens are in-memory (re-login after a server restart).
- Cosmetic ownership and equipment are validated on the server against saved progression. The prototype calculates learning progression in the browser before syncing it.
- The server checks company upgrade prices and balances and saves Budget deductions and inventory together. It uses the prototype's synced learning rewards as the source of Budget.
- Everything (users, progress, tasks, admin drafts) is stored in one JSON file, `data/app/store.json` – fine for a hackathon, not for many concurrent users.
- The leaderboard mixes real users with fictional demo colleagues from `config/leaderboard-demo.json`; delete that file's entries for real use.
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
