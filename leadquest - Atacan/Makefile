PYTHON ?= python3

.PHONY: setup ingest run dev build reset check

## setup: check Python and create .env from the example (no packages needed)
setup:
	@$(PYTHON) -c "import sys; assert sys.version_info >= (3, 10), 'Python 3.10+ required'; print('Python', sys.version.split()[0], 'OK')"
	@test -f .env || (cp .env.example .env && echo "Created .env from .env.example")
	@mkdir -p data/raw data/processed
	@echo "Setup done. Next: put the Slack files into data/raw/, then run: make ingest && make run"

## ingest: turn the decks + commentaries in data/raw/ into data/processed/lessons.json
ingest:
	@$(PYTHON) pipelines/ingest.py

## run: start the app on http://localhost:8000 (ingests first if needed)
run:
	@test -f data/processed/lessons.json || $(PYTHON) pipelines/ingest.py
	@$(PYTHON) src/server.py

## dev: start Vite (run make run in a second terminal)
dev:
	npm run dev

## build: compile the React frontend
build:
	npm run build

## reset: delete admin drafts and analytics events (back to the config/ seed content)
reset:
	@rm -rf data/app && echo "Admin changes and events removed."

## check: validate the JSON config files
check:
	@for f in config/*.json config/*/*.json; do $(PYTHON) -c "import json,sys; json.load(open('$$f'))" && echo "ok $$f" || exit 1; done
