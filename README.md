# Hackathon project

> Replace the placeholders and update the commands as the project is built.

## Team & members

- Team: 42 Not a Name
- Members: Daniel Kubovič, Jan Alexandr Motyčka, Atacan Bilgen, Petr Bičan, Jakub Král, Petr Šalda

## Prerequisites

- TODO: List required tools and versions.
- Python 3, React, Vite

## Setup

1. Create a repository from the template. The template link is shared on Slack.
2. Copy `.env.example` to `.env` and fill in the required values.
   ```sh
   cp .env.example .env
   ```
3. Download the provided files from Slack into `data/raw/`. Keep their names and contents unchanged.
4. Run `make setup` after the team has implemented the setup target.

Use synthetic or mock data only. Do not use real Skoda or personal data. Keep secrets in `.env`, never in Git. Document every required variable with a dummy value in `.env.example`.

## Run pipeline

```sh
make ingest
```

TODO: Explain the inputs and outputs. The pipeline generates `data/processed/`. Do not edit generated data by hand.

## Run app

```sh
make setup
make run
```

- URL: https://42-not-a-name.github.io/Onboarding-Site/
- Test login: TODO. Document reproducible dummy credentials or how to seed them. Do not publish real credentials.

## Architecture

TODO: Describe the main components and data flow. Add diagrams or screenshots in `docs/` if useful.

## Known limitations

- TODO

## Working with Git

- Commit and push regularly so the team can share and recover its work.
- Before committing, use `git status` and `git diff` to review changes. Check for secrets, raw data and generated files.
- Commit the code, configuration, prompts, dependency lock files and instructions needed to reproduce the project. Do not rely on local-only settings.
- Coordinate changes with teammates and pull their work regularly. Use branches and pull requests if they help the team.
- If a secret is committed, tell the organizers and revoke or rotate it. Removing it in a later commit does not remove it from Git history.

## Optional design resources

Teams may use these resources for inspiration or create their own design. Using them is not required for the hackathon. If official brand assets are used, follow their applicable usage guidelines.

- [Flow library](https://flow-library.skoda-auto.com/) - a design and component reference.
- [Skoda company logos](https://www.skoda-storyboard.com/en/company-logo/) - official logo assets.
- [Skoda brand guidelines](https://www.slideshare.net/slideshow/brand_guidelines_of_the_company_skoda_-pdf/282813079) - a public copy of the guidelines, including the primary colors:
  - Emerald Green: `#0E3A2F`
  - Electric Green: `#78FAAE`

## Submission

The last commit before Friday 4 December 2026 at 10:30 counts. Make the repository public or give the organizers access as collaborators. Their GitHub usernames are shared on Slack.

Before submission, clone the repository into an empty folder and follow this README to set up and run the project. Provide the Slack files and local environment values as described above.
