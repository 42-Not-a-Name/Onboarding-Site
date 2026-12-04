# Data pipeline

Place ingestion and processing code here. Configure `make ingest` to run the pipeline with one command. Read the unchanged source files from `data/raw/` and generate outputs in `data/processed/`.

- `make ingest` → `ingest.py`: Slack decks (.pptx), commentaries (.docx, English + Czech), summary sheets (`Shrnutí`) and the self-assessment workbook (.xlsx) in `data/raw/` → `data/processed/lessons.json`, `media/`, `self-assessment.json`. Czech and English files are paired via `config/lesson-titles.json`.
- `make digest` → `digest.py`: ingested lessons + journey content + resources → `data/processed/digest.json` (module key points and the practice-question bank used by *Test your knowledge*).
