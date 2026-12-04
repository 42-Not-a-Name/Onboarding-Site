"""Turn the Slack files in data/raw/ into what the app reads (data/processed/):

- lessons.json: onboarding decks (.pptx) + narration scripts (.docx), in English and Czech,
  with summary sheets ("Shrnutí - …" decks) as learning modules;
- media/: the summary-sheet images;
- self-assessment.json: the requirement-profile self-assessment (.xlsx).

Uses only the Python standard library. Raw files are read, never changed or renamed.

Pairing: "Onboarding - Vacation.pptx" + "Commentary - Vacation.docx" become the lesson
"vacation". Czech files ("Komentář - Dovolená.docx", "Shrnutí - Dovolená.pptx", a Czech
"Onboarding - …" deck) are matched to the same lesson through config/lesson-titles.json.
File names also work when an upload replaced accents with "_" (e.g. "Koment___-_dovolen_").
"""

from __future__ import annotations

import difflib
import json
import re
import shutil
import sys
import unicodedata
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


TITLES = json.loads((ROOT / "config" / "lesson-titles.json").read_text(encoding="utf-8")).get("lessons", {})
PREFIXES = (("onboarding", "deck"), ("commentary", "commentary"), ("komentar", "commentary"), ("koment", "commentary"),
            ("shrnuti", "summary"), ("shrnut", "summary"))
CZ_CHARS = set("áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ")


def fold(text: str) -> str:
    """Lower case without accents: 'Dovolená' -> 'dovolena'."""
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()


def canon(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", fold(text))


def alias_pattern(alias: str) -> str:
    """Regex for an alias that also accepts names whose accented letters were dropped or
    replaced by '_' during upload ('Dovolená' matches 'dovolena' and 'dovolen_')."""
    out = []
    for ch in unicodedata.normalize("NFC", alias):
        if ch.isascii() and ch.isalnum():
            out.append(re.escape(ch.lower()))
        elif ch.isalpha():
            out.append("[a-z0-9]?")
    return "".join(out)


def match_slug(name: str, lang: str | None = None) -> str | None:
    key = canon(name)
    if not key:
        return None
    for slug, names in TITLES.items():
        for lg in ([lang] if lang else ["en", "cs"]):
            if any(re.fullmatch(alias_pattern(a), key) for a in names.get(lg, [])):
                return slug
    return None


def slug_and_kind(path: Path) -> tuple[str, str] | None:
    """Return (topic name from the file name, kind) where kind is 'deck', 'commentary' or
    'summary', or None if the file is not a lesson file."""
    name = re.sub(r"^[0-9a-f]{8}-", "", path.stem, flags=re.I)  # upload hash prefixes
    name = re.sub(r"[\s_]*\(\d+\)$", "", name)  # "file (1)" style duplicates
    low = fold(name)
    for prefix, kind in PREFIXES:
        if low.startswith(prefix):
            rest = re.sub(r"^[\s_\-–—]+", "", name[len(prefix):])
            # drop the rest of a mangled prefix ("Koment___-_…" keeps "___" after "koment")
            rest = re.sub(r"^[_\s]*[-–—][_\s]*", "", rest)
            return rest, kind
    return None


def default_slug(name: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", fold(name))).strip("-")


def looks_czech(text: str) -> bool:
    return sum(c in CZ_CHARS for c in text) >= max(3, len(text) // 200)


def clean(text: str) -> str:
    text = text.replace(" ", " ").replace("„", "“")
    text = text.replace("\uf0e0", "→").replace("\uf0e8", "→")
    text = re.sub(r"[\ue000-\uf8ff]", "", text)  # other symbol-font glyphs (Wingdings) mean nothing outside PowerPoint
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

SLIDE_HEADER = re.compile(r"^(?:Slide|Snímek)\s+(\d+)\s*:\s*(.+?)\s*\|\s*([\d:]+)\s*[–\-]\s*([\d:]+)\s*$")
HINT = re.compile(r"\s*\[([^\]]+)\]")


def without_hints(text: str) -> str:
    """Czech scripts carry pronunciation hints for the narrator: 'Workshop [vorkšop]'."""
    return clean(HINT.sub("", text))


def spoken(text: str) -> str:
    """The same text as it should be read aloud: the hint replaces the word before it
    (or the two words before it, when the hint starts like those: 'ŠKODA Space [škoda spejs]')."""
    def repl(words: list[str], hint: str) -> list[str]:
        n = 2 if len(words) >= 2 and len(hint.split()) >= 2 and canon(words[-2]) == canon(hint.split()[0]) else 1
        return words[:-n] + [hint]
    out: list[str] = []
    pos = 0
    for m in HINT.finditer(text):
        words = text[pos:m.start()].split()
        out += repl(words, m.group(1)) if words else [m.group(1)]
        pos = m.end()
    out += text[pos:].split()
    return clean(" ".join(out))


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
    title = without_hints(paragraphs[0]) if paragraphs else path.stem
    sections, current = [], None
    for text in paragraphs[1:]:
        m = SLIDE_HEADER.match(text)
        if m:
            current = {"n": int(m.group(1)), "title": without_hints(m.group(2)),
                       "start": _secs(m.group(3)), "end": _secs(m.group(4)), "narration": [], "speech": []}
            sections.append(current)
        elif current is not None:
            current["narration"].append(without_hints(text))
            current["speech"].append(spoken(text))
    for sec in sections:  # keep "speech" only where it differs from the text on screen
        if sec["speech"] == sec["narration"]:
            del sec["speech"]
    pick = lambda *keys: next((meta[k] for k in keys if meta.get(k)), "")
    czech = any(text.startswith("Snímek") for text in paragraphs)
    return {
        "title": title,
        "lang": "cs" if czech else "en",
        "sections": sections,
        "targetGroup": pick("target group", "cílová skupina"),
        "duration": pick("duration", "délka"),
        "words": pick("commentary length", "rozsah komentáře"),
    }


# ---------- Summary sheets ("Shrnutí - …") ----------

def parse_summary(path: Path, slug: str) -> dict | None:
    """A summary sheet is one picture; each slide highlights one part of it with a visible
    "!!FocusFrame" rectangle. Copies the picture to data/processed/media/ and returns the
    highlighted areas as fractions of the slide (x, y, w, h), first step = whole sheet."""
    with zipfile.ZipFile(path) as z:
        pres = ET.fromstring(z.read("ppt/presentation.xml"))
        size = pres.find("p:sldSz", NS)
        sw, sh = int(size.get("cx")), int(size.get("cy"))
        media = sorted(n for n in z.namelist() if n.startswith("ppt/media/") and n.lower().endswith((".png", ".jpg", ".jpeg")))
        if not media:
            return None
        biggest = max(media, key=lambda n: z.getinfo(n).file_size)
        ext = Path(biggest).suffix.lower()
        (OUT / "media").mkdir(parents=True, exist_ok=True)
        target = OUT / "media" / f"{slug}-summary{ext}"
        with z.open(biggest) as src, open(target, "wb") as dst:
            shutil.copyfileobj(src, dst)
        steps = []
        for name in _slide_order(z):
            root = ET.fromstring(z.read(name))
            frame = None
            for sp in root.iter(f"{{{NS['p']}}}sp"):
                nv = sp.find("p:nvSpPr/p:cNvPr", NS)
                if nv is None or "FocusFrame" not in (nv.get("name") or ""):
                    continue
                if sp.find(".//a:ln//a:alpha", NS) is not None:  # invisible (alpha 0) frames are morph helpers
                    alpha = sp.find(".//a:ln//a:alpha", NS).get("val")
                    if alpha == "0":
                        continue
                off, ext_ = sp.find(".//a:xfrm/a:off", NS), sp.find(".//a:xfrm/a:ext", NS)
                if off is not None and ext_ is not None:
                    frame = {k: round(int(v) / d, 4) for k, v, d in (("x", off.get("x"), sw), ("y", off.get("y"), sh),
                                                                     ("w", ext_.get("cx"), sw), ("h", ext_.get("cy"), sh))}
            steps.append(frame)
    return {"image": f"media/{target.name}", "ratio": round(sw / sh, 4), "steps": steps, "lang": "cs", "file": path.name}


# ---------- Requirement-profile self-assessment (.xlsx) ----------

XL = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}


def _xlsx_cells(z: zipfile.ZipFile) -> dict[str, dict[str, tuple[str, str]]]:
    """{sheet name: {cell ref: (value, formula)}} with shared strings resolved."""
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", XL):
            shared.append("".join(t.text or "" for t in si.iter(f"{{{XL['m']}}}t")))
    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    target = {r.get("Id"): r.get("Target") for r in rels.findall("rel:Relationship", NS)}
    out = {}
    for sh in wb.findall("m:sheets/m:sheet", XL):
        path = "xl/" + target[sh.get(f"{{{XL['r']}}}id")].lstrip("/").replace("xl/", "")
        cells = {}
        for c in ET.fromstring(z.read(path)).iter(f"{{{XL['m']}}}c"):
            v, f = c.find("m:v", XL), c.find("m:f", XL)
            val = v.text if v is not None else ""
            if c.get("t") == "s" and val:
                val = shared[int(val)]
            elif c.get("t") == "inlineStr":
                val = "".join(t.text or "" for t in c.iter(f"{{{XL['m']}}}t"))
            cells[c.get("r")] = (val or "", f.text if f is not None and f.text else "")
        out[sh.get("name")] = cells
    return out


def parse_self_assessment(path: Path) -> dict | None:
    """Statements rated 1-5 (column B), their competency (column J) and whether the scale is
    reversed (column I formula "IF(C17=1,5,…)"), plus the per-competency strength/potential tips."""
    with zipfile.ZipFile(path) as z:
        sheets = _xlsx_cells(z)
    rate = next((c for c in sheets.values() if sum(1 for k in c if k.startswith("J")) >= 10), None)
    if not rate:
        return None
    statements = []
    for ref, (text, _) in sorted(rate.items(), key=lambda kv: int(re.sub(r"\D", "", kv[0]))):
        m = re.fullmatch(r"B(\d+)", ref)
        if not m or not text.strip():
            continue
        row = m.group(1)
        comp = rate.get(f"J{row}", ("", ""))[0].strip()
        if not comp:
            continue
        statements.append({"n": len(statements) + 1, "text": clean(text), "competency": comp,
                           "reversed": "=1,5" in rate.get(f"I{row}", ("", ""))[1].replace(" ", "")})
    intro = next((clean(v) for k, (v, _) in rate.items() if len(v) > 300), "")
    tips = {}
    for cells in sheets.values():
        for ref, (text, _) in cells.items():
            m = re.match(r"\s*•\s*([^:]+):\s*(.+)", text.strip(), flags=re.S)
            if m and ref[0] in "KM":
                key = canon(m.group(1))
                tips.setdefault(key, {})["strength" if ref[0] == "K" else "potential"] = clean(m.group(2))
    comps = []
    for name in dict.fromkeys(s["competency"] for s in statements):
        close = difflib.get_close_matches(canon(name), list(tips), n=1, cutoff=0.8)  # tolerate typos in the sheet
        t = tips.get(close[0], {}) if close else {}
        comps.append({"name": name, "key": canon(name), "statements": sum(s["competency"] == name for s in statements),
                      "strength": t.get("strength", ""), "potential": t.get("potential", "")})
    return {"source": path.name, "lang": "cs", "scale": [1, 5], "strengthAbove": 3.9, "potentialBelow": 3.1,
            "intro": intro, "competencies": comps, "statements": statements}


# ---------- Merge ----------

def _slides(deck: dict | None, com: dict | None) -> list[dict]:
    by_n = {s["n"]: s for s in (com or {}).get("sections", [])}
    slides = []
    for s in (deck or {}).get("slides", []):
        c = by_n.get(s["n"], {})
        slide = {"n": s["n"], "title": c.get("title") or s["title"], "blocks": s["blocks"],
                 "narration": c.get("narration", []), "start": c.get("start"), "end": c.get("end")}
        if c.get("speech"):
            slide["speech"] = c["speech"]
        slides.append(slide)
    if not slides and com:  # commentary without deck still makes an audio lesson
        for c in com["sections"]:
            slide = {"n": c["n"], "title": c["title"], "blocks": [], "narration": c["narration"], "start": c["start"], "end": c["end"]}
            if c.get("speech"):
                slide["speech"] = c["speech"]
            slides.append(slide)
    return slides


def _version(parts: dict, lang: str, fallback_blocks: list[dict] | None = None) -> dict | None:
    deck = parts.get(("deck", lang), (None, None))[1]
    com = parts.get(("commentary", lang), (None, None))[1]
    if not deck and not com:
        return None
    slides = _slides(deck, com)
    if not deck and fallback_blocks:  # Czech narration over the English deck: keep its bullet points
        for s, en in zip(slides, fallback_blocks):
            s["blocks"] = en["blocks"]
    return {"title": (com or {}).get("title") or (deck or {}).get("title") or "",
            "targetGroup": (com or {}).get("targetGroup", ""),
            "durationSec": max([s["end"] or 0 for s in slides] + [0]),
            "hasDeck": deck is not None, "hasNarration": com is not None, "slides": slides}


def build() -> dict:
    if not RAW.exists():
        sys.exit(f"Missing {RAW}. Put the Slack files there first.")
    found: dict[str, dict] = {}
    ignored, assessment = [], None
    for f in sorted(RAW.iterdir()):
        if f.name.startswith(("~$", ".")):
            continue
        suffix = f.suffix.lower()
        if suffix == ".xlsx":
            try:
                got = parse_self_assessment(f)
            except (zipfile.BadZipFile, ET.ParseError, KeyError, ValueError) as e:
                print(f"  ! could not read {f.name}: {e}")
                got = None
            if got and got["statements"]:
                assessment = got
                print(f"  + self-assessment                               {len(got['statements'])} statements, {len(got['competencies'])} competencies")
            else:
                ignored.append(f.name)
            continue
        if suffix not in (".pptx", ".docx"):
            ignored.append(f.name)
            continue
        info = slug_and_kind(f)
        if not info:
            ignored.append(f.name)
            continue
        name, kind = info
        try:
            if kind == "commentary":
                data = parse_docx(f)
                lang = data["lang"]
                slug = match_slug(name, lang) or match_slug(data["title"], lang) or match_slug(name) or default_slug(name)
            elif kind == "summary":
                lang = "cs"
                slug = match_slug(name, "cs") or match_slug(name) or default_slug(name)
                data = (f, slug)  # parsed after all decks are known (needs the slug only)
            else:
                data = parse_pptx(f)
                text = " ".join(b["text"] for s in data["slides"] for b in s["blocks"]) + " " + data["title"]
                lang = "cs" if looks_czech(text) or re.search(r"_{1,}", name) and not match_slug(name, "en") else "en"
                slug = match_slug(name, lang) or match_slug(name) or default_slug(name)
        except (zipfile.BadZipFile, ET.ParseError, KeyError) as e:
            print(f"  ! could not read {f.name}: {e}")
            continue
        found.setdefault(slug, {})[(kind, lang)] = (f, data)

    lessons = {}
    for slug, parts in found.items():
        en = _version(parts, "en")
        cs = _version(parts, "cs")  # without a Czech deck the slides show Czech titles + captions only
        base = en or cs
        if base is None and ("summary", "cs") not in parts:
            continue
        summary = None
        if ("summary", "cs") in parts:
            f, _ = parts[("summary", "cs")]
            try:
                summary = parse_summary(f, slug)
            except (zipfile.BadZipFile, ET.ParseError, KeyError, ValueError) as e:
                print(f"  ! could not read summary {f.name}: {e}")
        base = base or {"title": slug, "targetGroup": "", "durationSec": 0, "hasDeck": False, "hasNarration": False, "slides": []}
        lesson = {"slug": slug, **base, "lang": "en" if en else "cs",
                  "files": {f"{k[0]}:{k[1]}": v[0].name for k, v in parts.items()}}
        if en and cs:
            lesson["cs"] = cs
        if summary:
            lesson["summary"] = summary
        lessons[slug] = lesson
        langs = "+".join(x for x, v in (("en", en), ("cs", cs)) if v)
        print(f"  + {slug:45s} {len(base['slides'])} slides, {langs or '—'}{', summary sheet' if summary else ''}")
    for name in ignored:
        print(f"  - not a lesson file: {name}")
    return {"generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"), "lessons": lessons}, assessment


def main() -> None:
    print(f"Reading {RAW.relative_to(ROOT)}/")
    OUT.mkdir(parents=True, exist_ok=True)
    if (OUT / "media").exists():
        shutil.rmtree(OUT / "media")
    data, assessment = build()
    out = OUT / "lessons.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(data['lessons'])} lessons to {out.relative_to(ROOT)}")
    sa = OUT / "self-assessment.json"
    if assessment:
        sa.write_text(json.dumps(assessment, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Wrote the requirement-profile self-assessment to {sa.relative_to(ROOT)}")
    elif sa.exists():
        sa.unlink()


if __name__ == "__main__":
    main()
