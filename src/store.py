"""Content and state storage.

Seed content lives in config/ (tracked in git). Admin edits are saved as drafts in
data/app/store.json and only reach learners when published. Deleting that file
resets the app to the seed content.
"""

from __future__ import annotations

import copy
import json
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "config"
PROCESSED = ROOT / "data" / "processed" / "lessons.json"
STORE = ROOT / "data" / "app" / "store.json"

_lock = threading.Lock()


def _read_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def seed_journeys() -> dict:
    return {p.stem: _read_json(p, {}) for p in sorted((CONFIG / "journeys").glob("*.json"))}


def seed_simulations() -> dict:
    return {p.stem: _read_json(p, {}) for p in sorted((CONFIG / "simulations").glob("*.json"))}


def seed_settings() -> dict:
    return _read_json(CONFIG / "settings.json", {})


def resources() -> list:
    return _read_json(CONFIG / "resources.json", {}).get("resources", [])


def lessons() -> dict:
    return _read_json(PROCESSED, {"generatedAt": None, "lessons": {}})


DIGEST = ROOT / "data" / "processed" / "digest.json"
SELF_ASSESSMENT = ROOT / "data" / "processed" / "self-assessment.json"


def self_assessment() -> dict | None:
    """The requirement-profile self-assessment from the Slack workbook (Czech, made by make ingest)
    merged with the English texts and competency descriptions in config/self-assessment.json."""
    src = _read_json(SELF_ASSESSMENT, None)
    cfg = _read_json(CONFIG / "self-assessment.json", {})
    if not src:
        return None
    comps = cfg.get("competencies", {})
    import difflib
    out = []
    for c in src.get("competencies", []):
        key = difflib.get_close_matches(c["key"], list(comps), n=1, cutoff=0.8)
        extra = comps.get(key[0], {}) if key else {}
        out.append({"id": extra.get("id", c["key"]), "source": c["name"], "name": {"cs": extra.get("cs", c["name"]), "en": extra.get("en", c["name"])},
                    "desc": extra.get("desc", {}), "statements": c["statements"],
                    "strength": {"cs": c["strength"], "en": extra.get("strength_en", "")},
                    "potential": {"cs": c["potential"], "en": extra.get("potential_en", "")},
                    "topics": extra.get("topics", [])})
    en = cfg.get("statements_en", [])
    statements = [{**s, "text": {"cs": s["text"], **({"en": en[i]} if i < len(en) else {})},
                   "competency": next((o["id"] for o in out if o["source"] == s["competency"]), s["competency"])}
                  for i, s in enumerate(src.get("statements", []))]
    return {"source": src.get("source"), "scale": src.get("scale", [1, 5]), "strengthAbove": src.get("strengthAbove", 3.9),
            "potentialBelow": src.get("potentialBelow", 3.1), "intro": cfg.get("intro", {"cs": src.get("intro", "")}), "scaleLabels": cfg.get("scaleLabels", {}),
            "competencies": out, "statements": statements}


def digest() -> dict:
    """Module key points and practice questions made by `make digest` (pipelines/digest.py)."""
    return _read_json(DIGEST, {"generatedAt": None, "journeys": {}})


def rebuild_digest() -> dict:
    """Run the digest pipeline in-process (admin button) and return the fresh digest."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("digest_pipeline", ROOT / "pipelines" / "digest.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.main()
    return digest()


def prompt(name: str) -> str:
    return (CONFIG / "prompts" / f"{name}.md").read_text(encoding="utf-8")


class Store:
    """Draft/published layers on top of the seed config, persisted as one JSON file."""

    def __init__(self) -> None:
        self.data = _read_json(STORE, {})
        self.data.setdefault("journeys", {})
        self.data.setdefault("simulations", {})
        self.data.setdefault("settings", None)
        self.data.setdefault("events", [])

    def _save(self) -> None:
        STORE.parent.mkdir(parents=True, exist_ok=True)
        tmp = STORE.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(STORE)

    # ----- generic layered collections -----

    def _layers(self, kind: str) -> dict:
        seeds = seed_journeys() if kind == "journeys" else seed_simulations()
        out = {}
        for key, seed in seeds.items():
            out[key] = {"published": seed, "draft": None, "source": "config", "updatedAt": None}
        for key, layer in self.data[kind].items():
            base = out.get(key, {"published": None, "draft": None, "source": "admin", "updatedAt": None})
            if layer.get("published") is not None:
                base["published"] = layer["published"]
                base["source"] = "admin" if key not in seeds else "config+admin"
            base["draft"] = layer.get("draft")
            base["updatedAt"] = layer.get("updatedAt")
            out[key] = base
        return out

    def items(self, kind: str, preview: bool = False) -> dict:
        res = {}
        for key, layer in self._layers(kind).items():
            item = (layer["draft"] if preview and layer["draft"] else None) or layer["published"]
            if item is not None:
                res[key] = copy.deepcopy(item)
        return res

    def admin_view(self, kind: str) -> dict:
        return self._layers(kind)

    def save_draft(self, kind: str, key: str, value: dict) -> None:
        with _lock:
            layer = self.data[kind].setdefault(key, {})
            layer["draft"] = value
            layer["updatedAt"] = time.time()
            self._save()

    def publish(self, kind: str, key: str) -> bool:
        with _lock:
            layer = self.data[kind].get(key)
            if not layer or not layer.get("draft"):
                return False
            value = layer.pop("draft")
            value["version"] = int(value.get("version", 0)) + 1
            value["status"] = "published"
            layer["published"] = value
            layer["updatedAt"] = time.time()
            self._save()
            return True

    def discard_draft(self, kind: str, key: str) -> None:
        with _lock:
            layer = self.data[kind].get(key)
            if layer:
                layer.pop("draft", None)
                if not layer.get("published"):
                    self.data[kind].pop(key, None)
                self._save()

    # ----- settings -----

    def settings(self) -> dict:
        return copy.deepcopy(self.data["settings"] or seed_settings())

    def save_settings(self, value: dict) -> None:
        with _lock:
            self.data["settings"] = value
            self._save()

    # ----- anonymous events for analytics -----

    def add_event(self, event: dict) -> None:
        with _lock:
            event["ts"] = time.time()
            self.data["events"].append(event)
            self.data["events"] = self.data["events"][-5000:]
            self._save()

    def events(self) -> list:
        return list(self.data["events"])
