"""Turn the onboarding decks (.pptx) and narration scripts (.docx) in data/raw/
into one lessons file the app reads: data/processed/lessons.json.

Uses only the Python standard library. Raw files are read, never changed.

A deck and its commentary are paired by topic name, so "Onboarding - Vacation.pptx"
and "Commentary - Vacation.docx" become one lesson with slug "vacation".
"""

from __future__ import annotations

import json
import re
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "processed"

NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}

SKIP_PLACEHOLDERS = {"sldNum", "ftr", "dt", "hdr"}


def slug_and_kind(path: Path) -> tuple[str, str] | None:
    """Return (slug, kind) where kind is 'deck' or 'commentary', or None if unrelated."""
    name = path.stem
    name = re.sub(r"^[0-9a-f]{8}-", "", name, flags=re.I)  # upload hash prefixes
    norm = re.sub(r"[\s_–—\-]+", "-", name.lower()).strip("-")
    norm = re.sub(r"-\d+$", "", norm)  # "file (1)" style duplicates
    for prefix, kind in (("onboarding-", "deck"), ("commentary-", "commentary")):
        if norm.startswith(prefix):
            return norm[len(prefix):], kind
    return None


def clean(text: str) -> str:
    text = text.replace(" ", " ").replace("„", "“")
    return re.sub(r"[ \t]+", " ", text).strip()


# ---------- PowerPoint ----------

def _slide_order(z: zipfile.ZipFile) -> list[str]:
    try:
        pres = ET.fromstring(z.read("ppt/presentation.xml"))
        rels = ET.fromstring(z.read("ppt/_rels/presentation.xml.rels"))
        target = {r.get("Id"): r.get("Target") for r in rels.findall("rel:Relationship", NS)}
        ids = pres.findall("p:sldIdLst/p:sldId", NS)
        return ["ppt/" + target[s.get(f"{{{NS['r']}}}id")].lstrip("/").replace("ppt/", "") for s in ids]
    except (KeyError, ET.ParseError):
        names = [n for n in z.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)]
        return sorted(names, key=lambda n: int(re.findall(r"\d+", n)[-1]))


def _paragraph(p: ET.Element) -> dict | None:
    runs = []
    for r in p.findall("a:r", NS):
        t = r.find("a:t", NS)
        if t is None or not t.text:
            continue
        rpr = r.find("a:rPr", NS)
        bold = rpr is not None and rpr.get("b") == "1"
        runs.append((t.text, bold))
    text = clean("".join(t for t, _ in runs))
    if not text:
        return None
    # "Bold lead-in" + "normal text" glued together in one paragraph -> markdown bold
    if len(runs) > 1 and runs[0][1] and not runs[-1][1]:
        lead = clean("".join(t for t, b in runs if b))
        rest = clean("".join(t for t, b in runs if not b))
        if lead and rest:
            text = f"**{lead}** {rest}"
    ppr = p.find("a:pPr", NS)
    level = int(ppr.get("lvl", "0")) if ppr is not None else 0
    has_bullet = ppr is not None and (ppr.find("a:buChar", NS) is not None or ppr.find("a:buAutoNum", NS) is not None)
    return {"text": text, "level": level, "bullet": has_bullet}


def parse_pptx(path: Path) -> dict:
    with zipfile.ZipFile(path) as z:
        slides = []
        deck_header = None
        for i, name in enumerate(_slide_order(z), 1):
            root = ET.fromstring(z.read(name))
            title, blocks = None, []
            for sp in root.iter(f"{{{NS['p']}}}sp"):
                ph = sp.find(".//p:nvPr/p:ph", NS)
                ph_type = ph.get("type") if ph is not None else None
                if ph_type in SKIP_PLACEHOLDERS:
                    continue
                body = sp.find("p:txBody", NS)
                if body is None:
                    continue
                paras = [x for x in (_paragraph(p) for p in body.findall("a:p", NS)) if x]
                if not paras:
                    continue
                if ph_type in ("title", "ctrTitle") and title is None:
                    title = " ".join(p["text"] for p in paras)
                    continue
                blocks.extend(paras)
            # Drop repeated deck header ("Onboarding – Vacation") and bare slide numbers.
            if i == 1:
                for b in blocks:
                    if b["text"].lower().startswith("onboarding"):
                        deck_header = b["text"]
            blocks = [b for b in blocks if b["text"] != deck_header and not b["text"].isdigit()
                      and not b["text"].lower().startswith("onboarding –")]
            slides.append({"n": i, "title": clean(title or ""), "blocks": blocks})
    return {"title": slides[0]["title"] if slides else path.stem, "slides": slides}


# ---------- Word ----------

SLIDE_HEADER = re.compile(r"^Slide\s+(\d+)\s*:\s*(.+?)\s*\|\s*([\d:]+)\s*[–\-]\s*([\d:]+)\s*$")


def _secs(ts: str) -> int:
    m, s = ts.split(":")
    return int(m) * 60 + int(s)


def parse_docx(path: Path) -> dict:
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    body = root.find("w:body", NS)
    paragraphs, meta = [], {}
    for el in body:
        tag = el.tag.split("}")[1]
        if tag == "p":
            text = clean("".join(t.text or "" for t in el.iter(f"{{{NS['w']}}}t")))
            if text:
                paragraphs.append(text)
        elif tag == "tbl":
            rows = []
            for tr in el.iter(f"{{{NS['w']}}}tr"):
                cells = [clean("".join(t.text or "" for t in tc.iter(f"{{{NS['w']}}}t"))) for tc in tr.iter(f"{{{NS['w']}}}tc")]
                rows.append(cells)
            if len(rows) >= 2:
                meta = {k.lower(): v for k, v in zip(rows[0], rows[1])}
    title = paragraphs[0] if paragraphs else path.stem
    sections, current = [], None
    for text in paragraphs[1:]:
        m = SLIDE_HEADER.match(text)
        if m:
            current = {"n": int(m.group(1)), "title": clean(m.group(2)),
                       "start": _secs(m.group(3)), "end": _secs(m.group(4)), "narration": []}
            sections.append(current)
        elif current is not None:
            current["narration"].append(text)
    return {
        "title": title,
        "sections": sections,
        "targetGroup": meta.get("target group", ""),
        "duration": meta.get("duration", ""),
        "words": meta.get("commentary length", ""),
    }


# ---------- Merge ----------

def build() -> dict:
    if not RAW.exists():
        sys.exit(f"Missing {RAW}. Put the Slack files there first.")
    found: dict[str, dict] = {}
    ignored = []
    for f in sorted(RAW.iterdir()):
        if f.suffix.lower() not in (".pptx", ".docx") or f.name.startswith("~$"):
            continue
        info = slug_and_kind(f)
        if not info:
            ignored.append(f.name)
            continue
        slug, kind = info
        entry = found.setdefault(slug, {})
        try:
            entry[kind] = (f, parse_pptx(f) if kind == "deck" else parse_docx(f))
        except (zipfile.BadZipFile, ET.ParseError, KeyError) as e:
            print(f"  ! could not read {f.name}: {e}")

    lessons = {}
    for slug, parts in found.items():
        deck = parts.get("deck", (None, None))[1]
        com = parts.get("commentary", (None, None))[1]
        by_n = {s["n"]: s for s in (com or {}).get("sections", [])}
        slides = []
        for s in (deck or {}).get("slides", []):
            c = by_n.get(s["n"], {})
            slides.append({
                "n": s["n"],
                "title": c.get("title") or s["title"],
                "blocks": s["blocks"],
                "narration": c.get("narration", []),
                "start": c.get("start"),
                "end": c.get("end"),
            })
        if not slides and com:  # commentary without deck still makes an audio lesson
            slides = [{"n": c["n"], "title": c["title"], "blocks": [], "narration": c["narration"],
                       "start": c["start"], "end": c["end"]} for c in com["sections"]]
        total = max([s["end"] or 0 for s in slides] + [0])
        lessons[slug] = {
            "slug": slug,
            "title": (com or {}).get("title") or (deck or {}).get("title") or slug,
            "targetGroup": (com or {}).get("targetGroup", ""),
            "durationSec": total,
            "hasDeck": deck is not None,
            "hasNarration": com is not None,
            "slides": slides,
            "files": {k: v[0].name for k, v in parts.items()},
        }
        print(f"  + {slug:45s} {len(slides)} slides, narration={'yes' if com else 'no'}")
    for name in ignored:
        print(f"  - ignored (not a lesson file): {name}")
    return {"generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "lessons": lessons}


def main() -> None:
    print(f"Reading {RAW.relative_to(ROOT)}/")
    data = build()
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / "lessons.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(data['lessons'])} lessons to {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
