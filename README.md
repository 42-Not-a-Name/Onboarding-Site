# LeadQuest – Škoda Leadership Journey

A gamified onboarding platform for new leaders at Škoda Auto (42 Prague × Škoda hackathon, 3–4 Dec 2026).

**Learn it. Experience it. Master it.** New leaders explore ten topics organised in **chapters** (four journey depths). Short missions (articles, narrated video lessons, podcasts, quizzes, reflections, discovery tasks, AI activities and real-life missions) build three leadership **resources** – Reputation, Budget and Productivity – which they carry into branching **workplace simulations** in a pixel-art office, followed by an **AI coaching review**.

## Game rules

- Modules unlock by learner level, starting with Module 1 at Level 1. Completing all missions in a module earns 100 XP, enough for one level.
- Reputation, Budget and Productivity each have a cap of 50 points per level. Mission rewards grow as modules unlock and as you progress through each module. You can retake completed missions for half their usual resources and earn XP on the first completion.
- The dashboard and journey map show which missions award the resources you need for the next simulation. The simulation brief lists recommended resources. You can start once its module unlocks.
- You bring your current resources into a simulation. The first attempt is always open. Pass to keep the result. If you fail, you lose 10% of each resource; a retry needs the amounts you started with and at least the recommended levels. Replaying a passed simulation needs the recommended levels. Lessons (new or retaken) earn the resources back.
- **Resource crisis:** if a resource drops to 0 during a simulation, the run pauses. Once per run you can sacrifice half of another resource (at least 8) for half that amount in the empty one, or stop and try again later. If a resource runs out again (or two at once), the simulation ends as not passed: the usual failure rules apply, so you rebuild your resources with lessons before the next attempt. Values: `config/settings.json → resources.simRescue`.
- **Simulation XP:** passing a simulation pays XP by grade – S 200, A 160, B 120 (`config/settings.json → xp.simulation` and `xp.simGrade`). A later, better grade pays only the difference, so replays can't farm XP. Progress saved before this rule gets the missing XP once on the next sign-in.
- **Fast track:** each chapter has a boss simulation. Pass it with grade **A or S** and the next chapter opens right away, whatever your level; the lessons you skipped stay available (and still give XP and resources) but are suggested after the new chapter's content. A B pass shows how close you were. Grades and on/off: `config/settings.json → fastTrack`. Experienced leaders can use this to test out of the basics.
- Admins can use *Users & tasks → Set level* to set a learner's XP to a level threshold. The new level raises the resource caps and can unlock modules.

Edit missions in `config/journeys/*.json`. Simulation thresholds, timers, timeout choices and character reactions are in `config/simulations/*.json`. Starting resources and retry penalties are in `config/settings.json`.

## Team & members

- Team: **Not A Name**
- Members: Atacan Bilgen, Jan Alexandr Motycka, Jakub Kral, Petr Bican, Petr Salda, Daniel Kubovic
- Product: LeadQuest

## Prerequisites

- Python **3.10+** (standard library only – no packages to install)
- A modern browser (Chrome, Edge, Firefox, Safari)
- Optional: an LLM API key (Anthropic or any OpenAI-compatible API)

## Setup

```sh
make setup                  # checks Python, creates .env from .env.example and the data folders
```

Download **all** Slack files into `data/raw/` exactly as downloaded – do not rename or convert them:

| Slack file | What the pipeline makes of it |
|---|---|
| `Onboarding - *.pptx` (English and Czech decks) | slides of a video / article lesson |
| `Commentary - *.docx`, `Komentář - *.docx` | narration, subtitles and transcript in English / Czech (Czech pronunciation hints like `Workshop [vorkšop]` are read aloud, never shown) |
| `Shrnutí - *.pptx` | a one-page summary sheet (picture + highlighted parts) → *learning module* missions and a "Summary sheet" panel in the lesson |
| `Můj požadavkový profil - sebehodnocení *.xlsx` | the requirement-profile self-assessment (35 statements, 10 competencies, reversed items, strength / potential tips) |
| PDFs, the hackathon intro deck | listed and skipped (their content is summarised in the culture and development missions in `config/journeys/`) |

English and Czech files of one topic are paired through `config/lesson-titles.json` (add a line when a new topic arrives). Names whose accents were replaced by `_` during an upload still match. `.env.example` lists every environment variable with dummy values.

Use synthetic or mock data only. Keep secrets in `.env`, never in Git.

## Run pipeline

```sh
make ingest
```

`pipelines/ingest.py` reads every file in `data/raw/` (stdlib zip + XML parsing) and writes:
- `data/processed/lessons.json` – per lesson the English version (slides, bullet points, narration, timecodes), the Czech version when a Czech commentary or deck exists (`cs`), and the summary sheet (`summary`: picture + highlighted areas);
- `data/processed/media/*` – the summary-sheet pictures, served at `/media/…`;
- `data/processed/self-assessment.json` – the self-assessment from the Excel workbook.

Files that are not lessons are skipped and listed. Do not edit generated data by hand – everything in `data/processed/` is rebuilt by the pipeline and is not committed.

```sh
make digest
```

`pipelines/digest.py` digests the fed data (the ingested lessons, the journey content in `config/journeys/` and the always-available resources) into `data/processed/digest.json`: per module the key points, the source lessons and a bank of practice questions. The bank holds the authored quizzes plus questions generated from the content (term definitions, slide topics, lesson goals), so new lessons in `data/raw/` grow the quiz after `make ingest digest`. The app fetches it through `/api/bootstrap` and `/api/digest`; admins can rebuild it from *Admin → Overview → Rebuild question bank*. `make run` builds it once if it is missing.

## Run app

```sh
make setup
make run
```

- URL: **http://localhost:8000**
- Language: switch **EN / CZ** in the top bar. With the Czech Slack files, lessons switch to the Czech narration, subtitles and a Czech voice (if the browser has one).
- Learner: sign in with **any username** (e.g. `alex`). The prototype uses no learner password. The first sign-in starts the questionnaire, character creator, and office tour. Progress is saved on the server per user and cached in the browser.
- Admin (HR / learning admins): **http://localhost:8000/#/admin**, test login **`admin` / `changeme`** (from `APP_ADMIN_USER` / `APP_ADMIN_PASSWORD` in `.env`).
- Demo shortcuts: *Settings → Demo tools* has one-click buttons – give 100 XP, give resources, unlock the next chapter, reset common-space conversations, reset pop quizzes, unlock an achievement (shows the bubble), complete module 1 or modules 1–2.
- The *Admin area* link only appears for someone signed in as admin. Admins sign in from the login screen link or **#/admin**.

[preview.html](preview.html) is the team's first standalone design prototype (onboarding screens only). Open it directly in a browser if you are curious; the real app is `make run`.

### Character and cosmetics

The character creator lets new learners choose a skin tone, hair, outfit, and starter accessories. Returning learners can open **Wardrobe** from the **Customization** tab, office, or profile menu to customize their character and keep their current journey progress. The **Customization** tab groups **Wardrobe**, **Office Furniture**, **Company**, and **Company Upgrades** in one place.

The wardrobe has All, Unlocked, and Locked filters. Select an item to preview it and see its unlock requirements. Level 5 earns the Trailhead Hoodie, the first completed mission earns the First Step Pin, and a 30-day streak earns the Dawnweaver Cape. Other items reward existing achievements, achievement collections, and simulation passes. Earned cosmetics and equipped appearance are saved per account. The server checks ownership when a learner equips an item and grants eligible rewards from saved progress on sign-in or sync.

Add items in `config/cosmetics.json` using an existing silhouette and palette or add a new silhouette in `src/web/js/character-art.js`. Unlock rules support `level`, `achievement`, `streak`, and `simulations`. Demo tools pause real cosmetic rewards for that account until *Reset progress*. Learners keep previously earned items when resetting journey progress.

Run `make check` to validate configuration and `make test` to check customization ownership, purchases, and persistence.

### My Office furniture

Open **Furniture** from My Office or its computer to preview and place furniture. Everyone starts with a basic set. The Ergonomic Mesh Chair unlocks at Level 2 and the Sit–Stand Desk at Level 5. More pieces unlock through Level 20 using the existing XP levels.

Furniture is cosmetic and free to place. Unlocked items and your layout stay with your account, including pieces available to you under the previous system. Set the required level for each piece with `personalLevel` in `config/office.json`.

### Company upgrades

Open **Company** from the office or its computer to see your installed equipment in six shared areas. In **Company upgrades**, use **Current** and **Preview** to compare the room and check the gain multipliers before you buy. Equipment cards show how much extra Budget you need for an unaffordable item. Switching between owned items is free.

The first ergonomic employee chair costs 7 Budget. A new learner starts at 5 and can earn 2 from *Your first 90 days as a leader*. A single premium investment costs up to 34 Budget. The full premium company costs 301 Budget. Demo Budget stays in the demo journey.

Installed company equipment adds small increments to newly earned Productivity and Reputation. Fractional bonuses carry into whole points within the existing resource caps. Budget rewards and losses use the original rules.

Earlier purchases keep their original IDs, ownership, and installed bonuses. Each slot maps to its corresponding company area. Installed company equipment determines the gain multipliers.

`config/office.json` holds the areas, prices, starter equipment, styles, and bonus increments in thousandths. Company bonuses remain capped at ×1.100 for Productivity and ×1.075 for Reputation. The strongest Productivity setup reaches ×1.090 Productivity and ×1.069 Reputation. The full premium company reaches ×1.087 Productivity and ×1.071 Reputation.

### AI

Set `LLM_API_KEY` in `.env` to use a real model for the AI Mentor chat and the post-simulation review (Anthropic keys are auto-detected; set `LLM_PROVIDER=openai` and `LLM_BASE_URL` for OpenAI-compatible APIs). Without a key – or if a call fails – the app falls back to offline logic: keyword retrieval over the lessons for the mentor, and scenario-authored feedback for the review. Prompts live in `config/prompts/`.

## 3-minute demo script

1. **Sign in** as `alex` → one-screen questionnaire (pick *First-time leader* and a focus topic) → create the character → the office tour.
2. **Command Center**: the personalisation note ("Because you are a first-time leader… ★"), *Your first days* checklist, **Daily quests** and the **Cohort challenge**. Press *Continue* → a 4-minute article → reward pop-up with resources, XP, the 1–5 rating and achievement / cosmetic bubbles.
3. **Common space** (door in the office): talk to a colleague → resources change, a relationship heart fills (3 hearts unlock a personal tip). Click the quiz kiosk → *Test your knowledge*.
4. **AI Mentor**: *Quiz me on my last lesson* and *Prepare me for the simulation* (work without an API key).
5. **Simulation** *Week One*: boss intro, full screen, decisions with faces and resource pop-ups → review with **grade S/A/B/C**, radar, AI coaching → *Download result card*.
6. **Switch to CZ**: the same lesson plays the Czech commentary; open a *learning module* (summary sheet) and *My requirement profile*.
7. **Admin** (`#/admin`, `admin` / `changeme`): Overview → *Add new* → add a module in 10 seconds → *Preview as learner*; Analytics shows live ratings, minutes per lesson and the cohort's requirement profile.

Shortcut for the demo: *Settings → Demo tools* (give XP / resources, unlock the next chapter, complete modules).

What to point out on the way: the *Fast track* note on the *Week One* briefing (an S or A opens Chapter 2 straight away), the single glowing next step in the office, the chapter card after *Complete modules 1–2*, the colleague who drops by afterwards, picking a title on *Achievements* and seeing it on the leaderboard.

## Demo flow (for the pitch)

0. **Office home**: the learner lands in a pixel-art office. Click the **computer** (lessons, journey, library, mentor…), **whiteboard** (next simulation), **bookshelf** (library), **trophies**, **calendar** (streak), **inbox** (HR tasks) or **Sprout** (AI mentor). The **door** leads to the **common space**: colleagues start conversations whose answers add or cost resources (once per colleague per day), and **pop quizzes** repeat questions from passed quizzes. The **Your work** side panel (toggle) shows the current lesson, HR tasks, streak, next simulation and the weekly leaderboard. **Menu view** switches to the classic screens at any time.
0. **Test your knowledge**: the quiz kiosk in the common space and the banner at the top of the *Resource Library* start a mixed quiz over every module up to the current one (or modules you pick). Questions come from the digest. Each correct answer gives +2 of the resource its topic trains (shown right away, daily cap 30); wrong answers never cost anything, and the result shows the total gained. Passing (70 %+) also gives XP once a day. All values are in `config/settings.json` → `knowledgeTest`. The result shows the score per module and the missed questions with links back to the lessons.
0. **Achievements**: each unlock pops up as its own bubble (never inside the lesson summary). Badges have a rarity – common, uncommon, rare, epic, legendary – shown with the same tier colours as the wardrobe; earned badges are framed and coloured, locked ones stay grey with progress.
0. **Daily quests**: three small goals per day ("finish a lesson" plus two rotating: quiz answers, a colleague chat, a mentor question, two lessons) – all three give bonus XP and resources once a day. Config: `config/settings.json → dailyQuests`.
0. **Your first days**: a checklist of the onboarding basics (access, first 90 days, manager, HR Business Partner, 1:1s, requirement profile, Škoda Space); mission items tick themselves. Config: `settings.json → dayOne`.
0. **Cohort challenge**: everyone onboarding shares a weekly XP goal (no ranking) – your contribution is highlighted.
0. **Colleague hearts**: helpful replies in the common space build a relationship (0–5 hearts); 3 hearts unlock a personal leadership tip, 5 hearts the *Trusted Colleague* badge.
0. **Simulations as boss challenges**: a 3-2-1 intro, a BOSS tag on the journey map, a grade (S = flawless, A = strong, B = passed, C = not yet) with the best grade kept, and a downloadable result card (PNG).
0. **Mentor quick actions**: *Quiz me on my last lesson* (from the digest question bank) and *Prepare me for the simulation* (goals, cast, your resources vs. the requirement, lessons that close the gap).
0. **Requirement profile**: *Transition into Leadership → My requirement profile – self-assessment* asks the 35 statements from the Slack workbook (1–5, one competency per page) and shows a radar of the 10 competencies, strengths (> 3.9) and potentials (< 3.1) with the workbook's tips and links to matching modules. The result also appears on the *Achievements* page, stars side missions in the modules linked to your potentials, and sends only the anonymous averages to *Admin → Analytics* (cohort view).
0. **Learning modules**: the Czech summary sheets (`Shrnutí`) become *learning modules* – the sheet is highlighted part by part, with the matching part of the commentary next to it. Every lesson with a summary sheet also shows it in a *Summary sheet* panel.
0. **Leader feedback**: after each lesson and simulation the reward pop-up asks *How useful was this?* (1–5 stars + optional comment, anonymous). *Admin → Analytics → Live on this server* shows the average rating, the real minutes spent per lesson, the latest comments and the lowest-rated lessons.
0. **Culture & development content**: the values and Human Touch, the behavioural model (four stages per value), the requirement profile and the path into management (incl. leading in the tariff area) are missions with quizzes and a reflection, written from the provided PDFs.
0. **Notifications**: the bell colours every update by kind – achievements in their rarity colour, level ups, new chapters, streaks, new HR tasks and missed tasks – with a legend on top.
0. **Streaks**: daily learning builds a streak with milestone rewards. Weekends are free days: a gap of Saturday/Sunday never breaks the streak, and the copy stays positive ("One lesson today keeps it going"). The **leaderboard** shows weekly and all-time XP, with an anonymous display option and fictional demo colleagues.
0. **Calm celebrations**: achievement bubbles, cosmetic unlocks, level-ups and chapter cards go through one queue – one at a time, never on top of an open window, a running simulation or its review. A batch of more than three badges is summarised. Level-ups get confetti, a short banner and a hop of your avatar; numbers count up and bars fill in the header. Reduced-motion settings turn the animations off.
0. **One next step**: the office shows a single glowing object (computer for the next lesson, whiteboard when a simulation is next) with a pulsing hint line under the scene. The *Your work* panel leads with **Your next step**; streak and daily quests are one line each, and simulation, leaderboard and chapter info sit under *More*. On the Command Center, daily quests and *Your first days* are collapsible too (the open/closed choice is remembered).
0. **Your office grows**: the trophy shelf shows your three rarest badges in their rarity colours; chapter 2 adds a plant, chapter 3 a framed certificate, chapter 4 a gold star and a big plant. The side panel says what the next chapter adds.
0. **Colleagues notice**: after a passed simulation, a level-up, a new chapter or a 3-heart relationship, a colleague drops by your office with a speech bubble ("Heard you nailed Week One!"). Click them for a high five.
0. **Titles**: on the *Achievements* page pick one earned badge as your title – it shows under your name in the sidebar and next to your name on the leaderboard (hidden when you are anonymous).
0. **Chapters**: journey depths are presented as chapters of your leadership story. Reaching a new one shows a *Chapter complete* card (new topics, the next boss, the office upgrade) – after the simulation review, not on top of it. An A or S in a chapter's simulation **fast-tracks** you into the next chapter (*Fast track!* card); the briefing says so up front and locked topics mention it as a second way in.
0. **HR tasks**: admin → *Users & tasks* → pick learners, title, deadline, reward, penalty, optional linked lesson. The task appears in the learner's bell and side panel with a countdown; linked tasks complete automatically with the lesson; missed deadlines cost the configured resources.

1. One-screen questionnaire (name, experience, up to 3 focus topics, learning format, language) → starter character creator → personalised focus topics and side missions.
2. Guided tour of all pages.
3. **Command Center** → resources vs. the next simulation's requirements → *Continue* (picks the lesson that boosts what you lack) → XP + resource reward animation, level-ups, badges.
4. **My Journey**: chapter bands with topic islands (pan, zoom, overview, minimap; mobile: vertical path). *Target a resource* highlights missions that give it. Click any node for gains, requirements and lock reasons.
5. **Simulation**: runs full screen without the menus or the AI Mentor and can't be left until it is finished (a refresh resumes it). Briefing → the camera flies from the whole office into the room where the conversation happens (*Overview* zooms back out). Lines appear as **speech bubbles over people's heads** (typed out) as well as in the dialogue panel; narration appears as a caption. After each decision, faces change (happy, neutral, worried, sad, angry, surprised) and stay changed in later scenes. The resource changes pop up over the person you are talking to (e.g. **+6 ❤**, **−4 💼**), with a green or red flash. Some moments are **timed**: if you hesitate, the situation decides for you; this can be turned off in *Settings*. Inbox, policy drawer and optional investigations are still there. The decisions per run are 7 for *Week One*, 9–11 for *The Difficult Conversation* (depending on your route) and 8 for *The January Vacation Puzzle*, with consequences that come back later: conditional lines and epilogues.
6. **AI review**: competency radar, decision timeline, strengths, areas to develop, alternative approaches and recommended lessons for your next attempt.
7. **Admin**: an *Overview* with learner and content numbers, quick actions and a content-health checklist (drafts, missing Czech texts, empty modules, question bank). *Add new* opens one wizard for a module or any lesson type – only a title is needed, IDs are made from it, and new content starts as a draft. A save bar appears while there are unsaved changes. Also drag-and-drop mission ordering, mission/topic editor (EN + CZ fields, prerequisites, XP, draft/publish), new journeys, simulation JSON editor with validator, XP settings, analytics, *Preview as learner*.

## Pixel-art world

The office, the common space, the company areas, the furniture shop, the character creator and the
workplace simulations are drawn as pixel art by a small engine in `src/web/js/`:

- `pixel.js` – paints sprites into a pixel buffer, adds one dark outline, caches them as PNG data URLs
  and places them in the SVG scenes with nearest-neighbour scaling (plus a tiny pixel font for badges).
- `pixel-people.js` – the people. Every cosmetic (skin tones, 7 hairstyles, hair colours, 9 outfits,
  caps, crowns, glasses, visors, masks, lanyards, pins, capes) is a layer on the same 26×40 grid, so any
  combination lines up. Seven facial expressions for the simulations. Each colleague in the
  simulations and the common space has their own look (hairstyle, outfit, glasses, beard, hi-vis vest…).
- `pixel-office.js` – every furniture item in every style (desks, chairs, computers, monitors, lamps,
  plants, shelves, wall decor, sofas, floors, walls), the rooms and the shared pieces.
- `pixel-scene.js` – composes a scene and sorts everything by where it touches the floor, so people
  stand in front of or behind furniture correctly.

PNG exports of every sprite (people, colleagues' expressions, all furniture styles, rooms, complete
scenes and the simulation map) are in `src/web/img/sprites/`. See the README there.

Within a scene, people and furniture share one pixel size (3 SVG units per pixel in the office,
common space and company areas; 2.6 in the simulation map).

## Škoda look & feel (light and dark mode)

The UI follows the **Škoda Brand Guideline 2.0 (2023)** and the **Škoda Flow** design system (tokens and component styles from `@skodaflow/web-library`):

- **Typography:** SKODA Next everywhere (`src/web/fonts/SKODANext-*.otf`, web-font version W05 shipped with Škoda Flow). Light weight for body copy and large headlines, Bold for emphasis; mixed/sentence casing, no all-caps headlines or labels.
- **Colours:** Emerald Green `#0E3A2F` and Electric Green `#78FAAE` as primary colours; Flow greys for surfaces; Flow semantic colours for states. In light mode, filled brand boxes (hero, banners, badges, completed journey nodes) use Electric Green with Emerald text; in dark mode they use Emerald. The three resources are the key signal of the game, so they use vivid versions of the tertiary infographic colours (light: Red `#E52E3A`, Orange `#F59A00`, Blue `#0B6BD3`; dark: `#F15252`, `#F7B046`, Teal `#1ED4DF`) with tinted backgrounds and a solid icon dot. Text uses only Emerald, Electric, black or white, apart from the resource labels.
- **Brand marks:** the official wordmark and picturemark vectors (from the guideline) in `ui.js` (`wordmark()`, `pictomark()`, `brandLockup()`); favicon = picturemark in Electric Green on Emerald Green, as the guideline requires. Minimum size and clear space are respected; the logo is never written as text.
- **Components (Flow):** pill buttons (Electric primary with Emerald text, Emerald secondary CTA, 2px outline), pill chips and segmented controls, flat 8px cards with a 1px ring, underlined tabs, 8px pill progress bars, filled text fields with an underline, blue focus ring, Flow icon glyphs (`icons.js`).
- **Škoda facets:** angular shapes in one primary colour, 10–35°, at most three per layout, never over text (`facets()` in `ui.js`, CSS clip-paths in `css/skoda.css`) on the login, hero, onboarding and character banners.
- **Light / dark:** Flow's light palette and dark palette (graphite `#161718` / `#232425` with Electric Green accents). Switch with the sun/moon button in the top bar, on the sign-in screen or in *Settings → Appearance* (Light, Dark or System). Tokens live at the top of `css/app.css` (`[data-theme]`); JS-drawn SVG reads the same palette from `js/theme.js`.

Brand assets (fonts, logos) belong to Škoda Auto a.s. and are used here for an internal Škoda hackathon prototype only.

## Tests

```sh
make check   # validates every JSON file in config/
make test    # unit tests (standard library unittest, no packages)
```

## Architecture

```
data/raw/ (Slack files) ──make ingest──▶ data/processed/lessons.json ─┐
                         ──make digest──▶ data/processed/digest.json  ─┤  (key points + question bank)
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
- Czech narration exists for 7 of the 8 Slack lessons ("new hire" is English only). Where there is no Czech deck, the Czech video shows the slide titles and subtitles instead of the English bullet points. Summary sheets are pictures, so their text is Czech in both languages (the explanation next to them follows the UI language).
- The self-assessment needs the Excel workbook in `data/raw/`; without it the mission says the content is missing. Answers stay in the learner's own progress and are not shown to admins.
- Narration quality depends on the browser's built-in voices.
- Three simulations are authored, one per chapter 1–3; chapter 4 has none yet, so it opens by level (or by fast-tracking through *The January Vacation Puzzle*). New scenarios can be added as JSON without code changes.
- Achievements, titles, chapters and the fast track are calculated in the browser and synced; the server only checks that a leaderboard title belongs to an earned achievement.
- The unit tests cover the pipelines, digest, characters, office purchases and titles. The UI was checked with Playwright runs (all pages, EN/CZ, light/dark, phone/tablet/desktop) that are not part of the repo.
- Progress saved by the previous version (before resources) is not migrated – the browser starts fresh.
- Analytics combine a fixed fictional cohort with live anonymous events from this server.
- Internal systems (Škoda Space, ŠkoPilot, eAbsence, SuccessFactors) are referenced, not integrated. All people, contacts and numbers are fictional.

## Working with Git

- Commit and push regularly. Before committing, use `git status` and `git diff` – check for secrets, raw data and generated files.
- `data/raw/*`, `data/processed/*`, `data/app/` and `.env` are ignored.

## Submission

The last commit before Friday 4 December 2026 at 10:30 counts. Make the repository public or add the organizers as collaborators. Before submission, clone into an empty folder and follow this README.
