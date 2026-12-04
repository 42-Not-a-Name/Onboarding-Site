# LeadQuest · Škoda Leadership Journey

**A bilingual onboarding game for new Škoda leaders.** Learn the essentials in short missions, then put them to work in branching workplace simulations. Explore ten topics across four chapters from your own pixel-art office.

Built at the 42 Prague × Škoda hackathon.

[Demo walkthrough](#three-minute-demo) · [Run locally](#run-locally) · [Architecture](#architecture)

![The LeadQuest starter office, with the player, desk, whiteboard and Sprout the mentor](src/web/img/sprites/scenes/office_starter-furniture.png)

## The leadership journey

```mermaid
flowchart TD
    Learn["Complete a mission"] --> Earn["Earn XP and resources"]
    Earn --> Decide["Make a decision"]
    Decide --> Review["Get coaching"]
    Review -->|Next lesson| Learn
```

- **Learn.** The onboarding questionnaire tailors which missions are suggested. Choose from articles, narrated lessons, quizzes and on-the-job tasks. Missions build Reputation, Budget and Productivity.
- **Practise.** Bring those resources into *Week One*, *The Difficult Conversation* or *The January Vacation Puzzle*. Choices change how colleagues respond and which options are available later.
- **Progress.** Reviews show a grade, competency radar and recommended lessons. An A or S on a chapter simulation can unlock the next chapter early. Achievements unlock cosmetics, and learners can spend Budget on company upgrades that boost future resource gains.
- **Support.** Sprout, the AI Mentor, can quiz learners or help them prepare. HR admins can assign tasks, publish bilingual content and review cohort analytics.

## Three-minute demo

1. **Personalise.** Sign in as `alex`, choose *First-time leader* and a focus topic, then create an avatar.
2. **Earn resources.** In the office, open the computer and use *Continue* to show the recommended mission and its rewards.
3. **Make a decision.** Open the whiteboard and start *Week One*. Show how a choice changes a colleague’s reaction and your resources, then open the review and download the result card.
4. **Show the HR view.** Switch to **CZ** to show the bilingual experience, then open **Admin → Analytics** for lesson ratings and cohort results.

Use **Settings → Demo tools** to award XP or resources before the walkthrough. The [standalone design preview](preview.html) shows the original onboarding screens.

## Run locally

You’ll need **Python 3.10+**, **Make** and a modern browser. The app uses the Python standard library and runs without a frontend build.

```sh
make setup
# Place the supplied Slack files in data/raw/ to enable the source lessons.
make ingest
make run
```

Open [http://localhost:8000](http://localhost:8000). The app can also run with its built-in missions when the Slack files are unavailable.

| Role | Test login |
| --- | --- |
| Learner | Enter any dummy username, such as `alex`. |
| Admin | Open [the admin sign-in](http://localhost:8000/#/admin) and use `admin` / `changeme`. |

`make setup` creates `.env` from [`.env.example`](.env.example), including the dummy admin credentials. The mentor and simulation reviews work offline by default. To enable model calls, configure an Anthropic or OpenAI-compatible provider in `.env` using the variables listed in the example.

### Source files and generated data

Save the supplied Slack files in `data/raw/` exactly as downloaded. `make ingest` rebuilds the lessons and practice-question bank in `data/processed/`.

| Slack input | Generated output |
| --- | --- |
| `Onboarding - *.pptx`, `Commentary - *.docx`, `Komentář - *.docx` | `lessons.json` with slides, narration, subtitles and transcripts |
| `Shrnutí - *.pptx` | Summary sheets in `media/`, linked from the lessons |
| `Můj požadavkový profil - sebehodnocení *.xlsx` | `self-assessment.json` for the ten-competency self-assessment |

The pipeline pairs English and Czech material using [lesson titles](config/lesson-titles.json) and reports skipped files such as PDFs and the intro deck. Run `make digest` to rebuild only the practice-question bank from existing ingested content and configuration. See the [pipeline notes](pipelines/README.md).

Use mock data for accounts and demos. Keep `.env`, the Slack originals and generated data out of Git. Leave the data directories’ `.gitkeep` files in place.

## Architecture

```mermaid
flowchart TD
    Raw["Slack files"] --> Ingest["Ingest"]
    Ingest --> Processed["Processed content"]
    Processed --> Digest["Question bank"]
    Config["JSON content"] --> Digest
    Processed --> API["Python API"]
    Digest --> API
    Config --> API
    API <--> Browser["Web app"]
    API <--> Store["JSON store"]
```

The frontend uses vanilla JavaScript. The Python server serves lesson content, saves progress and runs the mentor and simulation reviews.

| To change | Start here |
| --- | --- |
| Missions, branching scenarios and rewards | [Journeys](config/journeys/), [simulations](config/simulations/) and [game settings](config/settings.json) |
| Wardrobe, furniture and company upgrades | [Cosmetics](config/cosmetics.json) and [office catalogue](config/office.json) |
| Coaching prompts | [Mentor and review prompts](config/prompts/) |
| Pixel art | [People](src/web/js/pixel-people.js), [furniture and rooms](src/web/js/pixel-office.js), [drawing engine](src/web/js/pixel.js) and [scene composition](src/web/js/pixel-scene.js) |

Admin edits take effect for learners after **Publish**. The UI uses Škoda Flow styling with light and dark modes. Škoda fonts and marks belong to Škoda Auto a.s. and are used for the hackathon prototype.

## Prototype limits

- Learner sign-in uses a username only. Admin sessions end when the server restarts, and user progress and admin content share a local JSON store.
- With the Slack files installed, Czech narration is available for seven of eight source lessons. Voice quality depends on the browser. The self-assessment requires the supplied workbook.
- Simulations cover the first three of four chapters. Škoda systems mentioned in the lessons are referenced for context.

## Checks

```sh
make check   # Validate JSON configuration
make test    # Run the standard-library unit suite
```

## Team

**42 Not a Name** · Daniel Kubovič, Jan Alexandr Motyčka, Atacan Bilgen, Petr Bičan, Jakub Král and Petr Šalda.
