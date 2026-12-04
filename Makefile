PYTHON ?= python3

.PHONY: setup ingest digest run reset check test

## setup: check Python and create .env from the example (no packages needed)
setup:
	@$(PYTHON) -c "import sys; assert sys.version_info >= (3, 10), 'Python 3.10+ required'; print('Python', sys.version.split()[0], 'OK')"
	@test -f .env || (cp .env.example .env && echo "Created .env from .env.example")
	@mkdir -p data/raw data/processed
	@echo "Setup done. Next: put the Slack files into data/raw/, then run: make ingest && make run"

## ingest: turn the Slack files in data/raw/ into data/processed/ (lessons, summary sheets, self-assessment) and refresh the digest
ingest:
	@$(PYTHON) pipelines/ingest.py
	@$(PYTHON) pipelines/digest.py

## digest: build module key points + practice questions from the fed data -> data/processed/digest.json
digest:
	@test -f data/processed/lessons.json || $(PYTHON) pipelines/ingest.py
	@$(PYTHON) pipelines/digest.py

## run: start the app on http://localhost:8000 (ingests and digests first if needed)
run:
	@test -f data/processed/lessons.json || $(PYTHON) pipelines/ingest.py
	@test -f data/processed/digest.json || $(PYTHON) pipelines/digest.py
	@$(PYTHON) src/server.py

## reset: delete admin drafts and analytics events (back to the config/ seed content)
reset:
	@rm -rf data/app && echo "Admin changes and events removed."

## check: validate the JSON config files
check:
	@for f in config/*.json config/*/*.json; do $(PYTHON) -c "import json,sys; json.load(open('$$f'))" && echo "ok $$f" || exit 1; done

## test: run the unit tests (standard library unittest, no packages needed)
test:
	@$(PYTHON) -m unittest discover -s tests
