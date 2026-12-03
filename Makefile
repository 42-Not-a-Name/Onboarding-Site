PYTHON ?= python3

.PHONY: setup ingest run build reset check

setup:
	npm install
	@test -f .env || (cp .env.example .env && echo "Created .env from .env.example")
	@mkdir -p data/raw data/processed

ingest:
	@$(PYTHON) pipelines/ingest.py

run:
	@test -f data/processed/lessons.json || $(PYTHON) pipelines/ingest.py
	npm run dev

build:
	npm run build

reset:
	@rm -rf data/app && echo "Admin changes and events removed."

check:
	@for f in config/*.json config/*/*.json; do $(PYTHON) -c "import json; json.load(open('$$f'))" && echo "ok $$f" || exit 1; done
