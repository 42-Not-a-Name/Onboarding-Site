"""AI Mentor and simulation review.

If LLM_API_KEY is set, answers come from a language model (Anthropic or any
OpenAI-compatible API). Without a key - or if the call fails - the app falls back
to offline logic: keyword retrieval over the lessons for the mentor, and
scenario-authored notes for the simulation review. The demo never breaks.
"""

from __future__ import annotations

import json
import math
import os
import re
import unicodedata
import urllib.error
import urllib.request

import store

LANG_NAMES = {"en": "English", "cs": "Czech"}


# ---------------------------------------------------------------- LLM client

def llm_config() -> dict | None:
    key = os.environ.get("LLM_API_KEY", "").strip()
    if not key or key == "changeme":
        return None
    provider = os.environ.get("LLM_PROVIDER", "").strip().lower()
    if not provider:
        provider = "anthropic" if key.startswith("sk-ant") else "openai"
    default_model = "claude-sonnet-5-5" if provider == "anthropic" else "gpt-4o-mini"
    return {
        "provider": provider,
        "key": key,
        "model": os.environ.get("LLM_MODEL", "").strip() or default_model,
        "base": os.environ.get("LLM_BASE_URL", "").strip().rstrip("/")
        or ("https://api.anthropic.com/v1" if provider == "anthropic" else "https://api.openai.com/v1"),
    }


def _post(url: str, headers: dict, body: dict, timeout: int = 40) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"content-type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def chat(system: str, messages: list[dict], max_tokens: int = 700) -> str:
    """Send a chat to the configured model. Raises on any failure."""
    cfg = llm_config()
    if not cfg:
        raise RuntimeError("no LLM configured")
    msgs = [{"role": m["role"], "content": m["content"]} for m in messages if m.get("content")]
    if cfg["provider"] == "anthropic":
        data = _post(f"{cfg['base']}/messages",
                     {"x-api-key": cfg["key"], "anthropic-version": "2023-06-01"},
                     {"model": cfg["model"], "max_tokens": max_tokens, "system": system, "messages": msgs})
        return "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text").strip()
    data = _post(f"{cfg['base']}/chat/completions", {"authorization": f"Bearer {cfg['key']}"},
                 {"model": cfg["model"], "max_tokens": max_tokens,
                  "messages": [{"role": "system", "content": system}, *msgs]})
    return data["choices"][0]["message"]["content"].strip()


# ---------------------------------------------------------------- retrieval

def _norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in text if not unicodedata.combining(c))


STOP = set("""a an the and or of to in on for is are be with what how why when who where do does
i my me you your it this that can should about at as from by we our they them if not
je jsou a i o v ve na pro se s z k ze to co jak proc kdy kdo kde mam muj moje me ty tvuj""".split())


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]{2,}", _norm(text)) if t not in STOP]


def _local(value, lang: str) -> str:
    if isinstance(value, dict):
        return value.get(lang) or value.get("en") or ""
    return value or ""


def build_chunks(journey: dict, lang: str) -> list[dict]:
    """Searchable pieces: lesson slides, authored articles and resources."""
    chunks = []
    by_source = {}
    for m in journey.get("missions", []):
        if m.get("source"):
            by_source.setdefault(m["source"], m)
        if m.get("body"):
            body = _local(m["body"], lang)
            for part in re.split(r"\n(?=## )", body):
                chunks.append({"text": part, "title": _local(m["title"], lang), "ref": m["id"], "kind": "mission"})
    for slug, lesson in store.lessons().get("lessons", {}).items():
        mission = by_source.get(slug)
        if lang == "cs" and lesson.get("cs"):  # the Czech commentary, when the Slack files include it
            lesson = {**lesson, **lesson["cs"]}
        for s in lesson["slides"]:
            text = " ".join(s.get("narration") or [b["text"] for b in s["blocks"]])
            if not text.strip():
                continue
            chunks.append({
                "text": f"{s['title']}. {text}",
                "title": _local(mission["title"], lang) if mission else lesson["title"],
                "ref": mission["id"] if mission else None, "kind": "lesson", "slide": s["title"],
            })
    for r in store.resources():
        chunks.append({"text": f"{_local(r['title'], lang)}. {_local(r['desc'], lang)} {_local(r.get('where'), lang)}",
                       "title": _local(r["title"], lang), "ref": r["id"], "kind": "resource"})
    return chunks


def search(query: str, chunks: list[dict], k: int = 4) -> list[dict]:
    q = set(_tokens(query))
    if not q:
        return []
    docs = [(c, _tokens(c["text"] + " " + c["title"])) for c in chunks]
    n = len(docs)
    df = {t: sum(1 for _, toks in docs if t in toks) for t in q}
    scored = []
    for c, toks in docs:
        if not toks:
            continue
        score = 0.0
        for t in q:
            tf = toks.count(t)
            # prefix match helps with Czech word endings (dovolena / dovolene)
            if not tf and len(t) > 4:
                tf = 0.6 * sum(1 for w in toks if w[:5] == t[:5])
            if tf:
                idf = math.log(1 + n / (1 + df.get(t, 0)))
                score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * len(toks) / 60))
        if score > 0:
            scored.append((score, c))
    scored.sort(key=lambda x: -x[0])
    return [dict(c, score=round(s, 2)) for s, c in scored[:k]]


# ---------------------------------------------------------------- mentor

OFFLINE_TEXT = {
    "en": {
        "intro": "Here is what your LeadQuest materials say about this:",
        "none": "I couldn't find this in your learning materials. For company rules, your HR Business Partner or the HR Service Desk is the safest source – and Škoda Space has the official methodologies.",
        "next": "Your next step on the journey is **{title}** ({minutes} min, +{xp} XP). It builds directly on what you have done so far.",
        "done": "You have completed every available mission – impressive! Revisit a simulation to try a different approach.",
        "offline": "Offline mentor mode – add an LLM_API_KEY for full conversations.",
        "see": "See also",
    },
    "cs": {
        "intro": "Tohle k tomu říkají tvé materiály v LeadQuestu:",
        "none": "V tvých výukových materiálech jsem to nenašel. U firemních pravidel je nejjistější tvůj HR Business Partner nebo HR Service Desk – oficiální metodiky najdeš ve Škoda Space.",
        "next": "Tvůj další krok na cestě je **{title}** ({minutes} min, +{xp} XP). Navazuje přímo na to, co už máš za sebou.",
        "done": "Dokončil/a jsi všechny dostupné mise – skvělé! Zkus si znovu simulaci s jiným přístupem.",
        "offline": "Offline režim mentora – pro plnohodnotné rozhovory přidej LLM_API_KEY.",
        "see": "Viz také",
    },
}

NEXT_WORDS = {"next", "recommend", "should", "focus", "dal", "doporuc", "dalsi", "zamerit"}


def _sentences(text: str, n: int = 2, drop: str = "") -> str:
    text = re.sub(r"[#*>]+|^\s*-\s+", " ", text, flags=re.M)
    text = re.sub(r"\s+", " ", text).strip()
    if drop and text.startswith(drop):
        text = text[len(drop):].lstrip(" .")
    parts = re.split(r"(?<=[.!?])\s+", text)
    return " ".join(parts[:n])


def mentor(payload: dict, journey: dict, settings: dict) -> dict:
    lang = payload.get("lang", "en")
    messages = payload.get("messages", [])[-12:]
    question = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    chunks = build_chunks(journey, lang)
    hits = search(question, chunks)
    progress = payload.get("progress", {})
    sources = []
    seen = set()
    for h in hits:
        if h["ref"] and h["ref"] not in seen:
            seen.add(h["ref"])
            sources.append({"ref": h["ref"], "title": h["title"], "kind": h["kind"]})

    if llm_config():
        context = "\n\n".join(f"[{h['title']}] {h['text'][:900]}" for h in hits) or "(no matching material)"
        prog = (f"Learner: {progress.get('name', 'the learner')}, level {progress.get('level', 1)}. "
                f"Completed missions: {', '.join(progress.get('completedTitles', [])[-12:]) or 'none yet'}. "
                f"Next mission: {progress.get('nextTitle', 'unknown')}. "
                f"Resources (percent; reputation/budget/productivity): {progress.get('resources', {})}. "
                "Missions raise these resources; simulations need minimum levels of them.")
        system = store.prompt("mentor").replace("{language}", LANG_NAMES.get(lang, "English"))
        system += f"\n\nLEARNER PROGRESS:\n{prog}\n\nCONTEXT:\n{context}"
        try:
            return {"reply": chat(system, messages), "sources": sources[:3], "mode": "llm"}
        except (urllib.error.URLError, RuntimeError, KeyError, ValueError, TimeoutError) as e:
            print(f"[ai] mentor LLM call failed, using offline mode: {e}")

    t = OFFLINE_TEXT.get(lang, OFFLINE_TEXT["en"])
    qtok = set(_tokens(question))
    if qtok & NEXT_WORDS or any(w.startswith(("doporuc", "dalsi")) for w in qtok):
        nxt = progress.get("next")
        reply = t["next"].format(**nxt) if nxt else t["done"]
    elif hits and hits[0]["score"] >= 1.2:
        lines = [t["intro"], ""]
        for h in hits[:2]:
            lines.append(f"**{h['title']}** – {_sentences(h['text'], 2, h['title'])}")
            lines.append("")
        reply = "\n".join(lines).strip()
    else:
        reply = t["none"]
    return {"reply": reply, "sources": sources[:3], "mode": "offline", "note": t["offline"]}


# ---------------------------------------------------------------- simulation review

def review(payload: dict, sim: dict) -> dict:
    """payload: {lang, log: [{node, choice, note, score}], meters, analysis}."""
    lang = payload.get("lang", "en")
    if not llm_config():
        return {"mode": "offline"}
    objectives = [_local(o, lang) for o in sim.get("objectives", [])]
    log = payload.get("log", [])
    lines = []
    for i, d in enumerate(log, 1):
        lines.append(f"{i}. Situation: {d.get('objective', '')}. Chose: \"{d.get('label', '')}\". "
                     f"Author note: {d.get('note', '')} (impact score {d.get('score', 0):+})")
    user = (f"SCENARIO: {_local(sim.get('title'), lang)} – {_local(sim.get('briefing'), lang)}\n\n"
            f"LEARNING OBJECTIVES:\n- " + "\n- ".join(objectives) +
            f"\n\nDECISIONS:\n" + "\n".join(lines) +
            f"\n\nFINAL INDICATORS: {json.dumps(payload.get('meters', {}))}\n"
            f"PASSED: {payload.get('passed')}\nPRE-ANALYSIS: {json.dumps(payload.get('analysis', {}), ensure_ascii=False)[:1500]}")
    system = store.prompt("review").replace("{language}", LANG_NAMES.get(lang, "English"))
    try:
        raw = chat(system, [{"role": "user", "content": user}], max_tokens=900)
        raw = re.sub(r"^```(?:json)?|```$", "", raw.strip()).strip()
        data = json.loads(raw[raw.find("{"): raw.rfind("}") + 1])
        data["mode"] = "llm"
        return data
    except (urllib.error.URLError, RuntimeError, KeyError, ValueError, TimeoutError) as e:
        print(f"[ai] review LLM call failed, using offline review: {e}")
        return {"mode": "offline"}
