# LeadQuest – Škoda Leadership Journey

A gamified onboarding platform for new leaders at Škoda Auto (42 Prague × Škoda hackathon, 3–4 Dec 2026), built with **React**, **Vite**, and the official **Škoda Flow Web Library** (`@skodaflow/web-library` & `@skodaflow/web-tokens`).

**Learn it. Experience it. Master it.** New leaders explore ten topics organised in **depths**. Short missions (articles, narrated video lessons, podcasts, quizzes, reflections, discovery tasks, AI activities and real-life missions) build three leadership **resources** – Reputation, Budget and Productivity – which they carry into branching **workplace simulations** in an isometric office, followed by an **AI coaching review**.

## Game rules (resources & depths)

- **Depths:** 1 Foundations → 2 Leading people → 3 Running the team → 4 Growing the team. Everything in an unlocked depth is open in any order. Passing a simulation of a depth opens the next one – the deeper you go, the more topics you can choose from.
- **Resources:** every mission shows what it gives (e.g. *+6 Budget, +3 Productivity*). Gains = base points × the depth multiplier (×1, ×1.5, ×2, ×2.5). Each depth has a cap (35 %, 60 %, 80 %, 100 %), so early modules can only take you so far.
- **Targeting:** the dashboard shows which resource you are short of for the next simulation and the quickest boost; the map can highlight missions by resource.
- **Simulations:** need minimum resources plus 2 lessons from their topic. They start from your real resources; your decisions move them. Pass → you keep the result. Fail → you lose 10 % of each resource (never below the entry requirement, so nobody gets stuck).
- Everything is configurable in `config/journeys/*.json`, `config/simulations/*.json`, `config/resources.json`, and `config/settings.json` – or live in the Admin area (`#/admin`).

## Team & members

- Team: TODO
- Members: TODO

## Prerequisites

- **Node.js** 20+ and **npm** 10+
- **Python 3.10+** (standard library only, used for `make ingest`)
- Optional: an LLM API key (Anthropic or any OpenAI-compatible API) in `.env`

## Setup

```sh
make setup
```

Download the Slack files into `data/raw/` **unchanged** (`Onboarding - *.pptx` decks and `Commentary - *.docx` narration scripts). Use synthetic or mock data only. Keep secrets in `.env`, never in Git.

## Run pipeline

```sh
make ingest
```

`pipelines/ingest.py` pairs each `.pptx` deck with its `.docx` commentary in `data/raw/` and writes `data/processed/lessons.json`. Do not edit generated data by hand.

## Run app

```sh
make run
```

- **URL**: `http://localhost:5173` (or `APP_PORT` / `VITE_PORT` from `.env`)
- **Learner**: no login needed – the first visit starts the 7-step onboarding questionnaire and 12-step guided tour. Progress is saved in browser `localStorage`.
- **Admin (HR / learning admins)**: `http://localhost:5173/#/admin`, synthetic test login **`admin` / `changeme`** (from `APP_ADMIN_USER` / `APP_ADMIN_PASSWORD` in `.env`).
- **Demo shortcut**: *Settings → Demo tools* jumps ahead (depth 1 lessons done → first simulation ready, or depth 1 passed + depth 2 lessons done → *"The Difficult Conversation"*).

## Architecture

```
data/raw/ (Slack files) ──make ingest──▶ data/processed/lessons.json ─┐
config/journeys/*.json   (topics, missions, quizzes…)  ───────────────┼─▶ Vite Local Backend (src/server/localBackendPlugin.js)
config/simulations/*.json (branching scenarios)        ───────────────┤      ├─ /api/bootstrap, /api/events, /api/ai/*, /api/admin/*
config/settings.json      (XP, levels, ranks, badges)  ───────────────┘      └─ drafts/published in data/app/store.json
                                                                                   │
                                                                                   ▼
                                                                      React + Škoda Flow SPA (src/)
                                                                        ├─ @skodaflow/web-library (SkodaThemeProvider, Logo, Icons, FlowFlag)
                                                                        └─ @skodaflow/web-tokens  (SKODA Next fonts & Flow color tokens)
```

## Known limitations

- No learner authentication; progress is stored per browser (`localStorage`). Admin tokens are in-memory.
- Provided Slack decks/commentaries are English-only; UI, journey structure, quizzes, and simulation framing support both Czech and English.
- Narration uses browser Web Speech Synthesis; subtitles and full transcripts are always available.
- Internal Škoda systems (Škoda Space, ŠkoPilot, eAbsence, SuccessFactors) are referenced with synthetic mock data only.
