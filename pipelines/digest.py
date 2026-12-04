"""Digest the fed learning content into one file the app fetches: data/processed/digest.json.

Sources (all read, never changed):
  - data/processed/lessons.json   the Slack decks + commentaries, made by `make ingest`
  - config/journeys/*.json        modules (topics) and missions with their texts and quizzes
  - config/resources.json         always-available policies, contacts and tools

For every module the digest holds key points, the sources it was built from and a bank of
practice questions for the "Test your knowledge" quiz. Questions come from the authored
quizzes and are generated from the content itself (term definitions, slide topics and lesson
goals), so new lessons dropped into data/raw/ grow the quiz after `make ingest digest`.

Standard library only. Output is deterministic for the same input.
"""

from __future__ import annotations

import json
import random
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "config"
LESSONS = ROOT / "data" / "processed" / "lessons.json"
OUT = ROOT / "data" / "processed" / "digest.json"

TERM_LINE = re.compile(r"^\s*[-*]\s+\*\*(.+?)\*\*\s*[–—:-]\s*(.+?)\s*$", re.M)
MD = re.compile(r"[*_`>#]")


def read(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def plain(text: str) -> str:
    return re.sub(r"\s+", " ", MD.sub("", text or "")).strip().rstrip(".")


def bi(en: str, cs: str | None = None) -> dict:
    return {"en": en, **({"cs": cs} if cs else {})}


def terms_of(mission: dict) -> list[dict]:
    """'- **Term** – definition' lines of an article, paired across languages by position."""
    body = mission.get("body") or {}
    en = TERM_LINE.findall(body.get("en", ""))
    cs = TERM_LINE.findall(body.get("cs", ""))
    out = []
    for i, (term, text) in enumerate(en):
        c = cs[i] if i < len(cs) and len(cs) == len(en) else None
        out.append({"term": bi(plain(term), plain(c[0]) if c else None),
                    "text": bi(plain(text), plain(c[1]) if c else None), "mission": mission["id"]})
    return out


def lesson_points(lesson: dict) -> list[str]:
    """Slide titles and first-level bullets of an ingested deck."""
    pts = []
    for s in lesson.get("slides", []):
        if s.get("title"):
            pts.append(plain(s["title"]))
        pts += [plain(b["text"]) for b in s.get("blocks", []) if b.get("bullet") and b.get("level", 0) == 0]
    return [p for p in pts if 8 <= len(p) <= 140]


def question(q: dict, options: list[dict], answer: int, explain: dict, source: dict, kind: str) -> dict:
    return {"q": q, "options": options, "answer": answer, "explain": explain, "source": source, "kind": kind}


def build() -> dict:
    lessons = read(LESSONS, {"lessons": {}}).get("lessons", {})
    resources = read(CONFIG / "resources.json", {}).get("resources", [])
    journeys = {p.stem: read(p, {}) for p in sorted((CONFIG / "journeys").glob("*.json"))}
    out = {"generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "sources": {"lessons": len(lessons), "resources": len(resources), "journeys": len(journeys)},
           "journeys": {}}

    for jid, journey in journeys.items():
        rng = random.Random(jid)  # stable shuffles
        missions = [m for m in journey.get("missions", []) if m.get("status") != "draft"]
        by_topic = {t["id"]: [m for m in missions if m.get("topic") == t["id"]] for t in journey.get("topics", [])}
        all_terms = [x for m in missions for x in terms_of(m)]
        all_goals = [(m, o) for m in missions for o in m.get("objectives", []) if o.get("en")]
        modules = {}

        for topic in journey.get("topics", []):
            tid = topic["id"]
            mine = by_topic[tid]
            src = lambda m: {"mission": m["id"], "title": m.get("title", {})}
            qs, points, used = [], [], []

            # 1. authored quiz and discovery questions
            for m in mine:
                if m.get("type") == "quiz":
                    for q in (m.get("quiz") or {}).get("questions", []):
                        qs.append(question(q["q"], q["options"], q["answer"], q.get("explain", {}), src(m), "quiz"))
                if m.get("type") == "discovery" and (m.get("discovery") or {}).get("question"):
                    d = m["discovery"]
                    qs.append(question(d["question"], d["options"], d["answer"], d.get("explain", {}), src(m), "discovery"))

            # 2. term -> definition, distractors from other terms
            for term in [x for m in mine for x in terms_of(m)]:
                others = [x["text"] for x in all_terms if x["text"]["en"] != term["text"]["en"]]
                if len(others) < 3:
                    continue
                wrong = rng.sample(others, 3)
                m = next(x for x in mine if x["id"] == term["mission"])
                qs.append(question(
                    bi(f"What does “{term['term']['en']}” mean here?", f"Co tu znamená „{term['term']['cs']}“?" if term["term"].get("cs") else None),
                    [term["text"], *wrong], 0,
                    bi(f"From “{m['title'].get('en', '')}”.", f"Z lekce „{m['title'].get('cs', '')}“." if m["title"].get("cs") else None),
                    src(m), "term"))
                points.append({"term": term["term"], "text": term["text"]})

            # 3. lesson goals: which of these is a goal of mission X
            for m in mine:
                goals = [o for o in m.get("objectives", []) if o.get("en")]
                foreign = [o for mm, o in all_goals if mm.get("topic") != tid]
                if not goals or len(foreign) < 3:
                    continue
                right = goals[0]
                qs.append(question(
                    bi(f"Which of these is a goal of “{m['title'].get('en', '')}”?",
                       f"Co je cílem lekce „{m['title'].get('cs', '')}“?" if m["title"].get("cs") else None),
                    [right, *rng.sample(foreign, 3)], 0,
                    bi("Each lesson lists its goals at the start.", "Každá lekce uvádí své cíle na začátku."), src(m), "goal"))

            # 4. ingested decks: which lesson covers this slide
            decks = [(m, lessons[m["source"]]) for m in mine if m.get("source") in lessons]
            other_titles = [m.get("title", {}) for m in missions if m.get("topic") != tid and m.get("title")]
            for m, les in decks:
                used.append({"mission": m["id"], "lesson": m["source"], "slides": len(les.get("slides", []))})
                pts = lesson_points(les)
                points += [{"text": bi(p)} for p in pts[:4]]
                cs_slides = {x["n"]: x for x in (les.get("cs") or {}).get("slides", [])}
                for sl in les.get("slides", [])[1:3]:
                    if len(other_titles) < 3 or not sl.get("title"):
                        break
                    cs_title = cs_slides.get(sl["n"], {}).get("title")
                    qs.append(question(bi(f"Which lesson covers “{sl['title']}”?", f"Která lekce probírá „{cs_title}“?" if cs_title else None),
                                       [m["title"], *rng.sample(other_titles, 3)], 0,
                                       bi(f"It is part of the “{les.get('title', '')}” slides.",
                                          f"Je součástí lekce „{les['cs']['title']}“." if les.get("cs") else None), src(m), "slide"))

            # always-available resources of this module
            res = [{"id": r["id"], "kind": r.get("kind"), "title": r.get("title", {})} for r in resources if r.get("topic") == tid]

            # de-duplicate by English question text
            seen, bank = set(), []
            for q in qs:
                key = q["q"].get("en", "") if isinstance(q["q"], dict) else str(q["q"])
                if key not in seen:
                    seen.add(key)
                    bank.append(q)
            modules[tid] = {"title": topic.get("title", {}), "summary": topic.get("description", {}),
                            "keyPoints": points[:8], "lessons": used, "resources": res, "questions": bank}

        out["journeys"][jid] = {"title": journey.get("title", {}), "modules": modules}
    return out


def main() -> None:
    digest = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(digest, ensure_ascii=False, indent=1), encoding="utf-8")
    for jid, j in digest["journeys"].items():
        n = sum(len(m["questions"]) for m in j["modules"].values())
        print(f"{jid}: {len(j['modules'])} modules, {n} practice questions")
    print(f"Wrote {OUT.relative_to(ROOT)} (from {digest['sources']['lessons']} ingested lessons)")


if __name__ == "__main__":
    main()
