"""Admin analytics: a fictional demo cohort plus live, anonymous events from this server.

No real or personal data. The demo cohort is generated from a fixed seed so the
numbers are stable between runs.
"""

from __future__ import annotations

import random
from collections import Counter

FEEDBACK = [
    ("The simulation felt like a real Monday morning. I'll use the facts-first opening.", 5),
    ("Short missions fit between shifts. Audio lessons on the way to work are great.", 5),
    ("I finally know who my HRBP is – after four months in the role.", 4),
    ("Vacation rules were clear, but I'd like more on overtime.", 4),
    ("Would love a Czech voice for the audio lessons.", 3),
    ("The journey map makes it obvious what's next. No more searching the intranet.", 5),
    ("Some quizzes were too easy for experienced leaders.", 3),
]


def report(events: list[dict], journeys: dict) -> dict:
    rnd = random.Random(42)
    journey = journeys.get("new-leader") or next(iter(journeys.values()), {})
    topics = journey.get("topics", [])
    cohort = 48
    funnel = []
    remaining = cohort
    for i, t in enumerate(topics):
        remaining = max(4, int(remaining * (0.97 - 0.006 * i + rnd.uniform(-0.015, 0.015))))
        funnel.append({"topic": t["id"], "title": t["title"], "completed": remaining,
                       "pct": round(100 * remaining / cohort)})
    weeks = [{"week": f"W{w}", "active": rnd.randint(22, 41), "missions": rnd.randint(70, 160)} for w in range(36, 49)]
    sims = [{"sim": t.get("simulation"), "topic": t["title"], "attempts": rnd.randint(30, 60),
             "passRate": rnd.randint(62, 88)} for t in topics if t.get("simulation")]

    live = Counter(e.get("type") for e in events)
    live_missions = Counter(e.get("mission") for e in events if e.get("type") == "mission_complete")
    live_learners = len({e.get("anon") for e in events if e.get("anon")})
    latest_sa = {}
    for e in events:  # the newest self-assessment per anonymous learner
        if e.get("type") == "selfassessment" and isinstance(e.get("scores"), dict):
            latest_sa[e.get("anon") or id(e)] = e["scores"]
    sa_avg = {}
    for scores in latest_sa.values():
        for k, v in scores.items():
            sa_avg.setdefault(k, []).append(v)
    rated = [e for e in events if e.get("type") == "feedback" and isinstance(e.get("rating"), int) and 1 <= e["rating"] <= 5]
    minutes = [e.get("minutes") for e in events if e.get("type") == "mission_complete" and isinstance(e.get("minutes"), (int, float))]
    by_mission: dict = {}
    for e in rated:
        by_mission.setdefault(e.get("mission") or e.get("sim") or "?", []).append(e["rating"])
    return {
        "demo": True,
        "kpis": {
            "learners": cohort + live_learners,
            "completionRate": funnel[-1]["pct"] if funnel else 0,
            "avgCompletionDays": 41,
            "avgWeeklyMinutes": 38,
            "simPassRate": round(sum(s["passRate"] for s in sims) / len(sims)) if sims else 0,
            "satisfaction": 4.4,
        },
        "funnel": funnel,
        "weeks": weeks,
        "simulations": sims,
        "formats": [{"type": k, "share": v} for k, v in
                    (("video", 27), ("audio", 22), ("article", 19), ("quiz", 14), ("real", 11), ("ai", 7))],
        "feedback": [{"text": t, "rating": r} for t, r in FEEDBACK],
        "live": {
            "events": sum(live.values()),
            "learners": live_learners,
            "missionsCompleted": live.get("mission_complete", 0),
            "simulationsFinished": live.get("simulation_complete", 0),
            "topMissions": live_missions.most_common(5),
            "ratings": len(rated),
            "avgRating": round(sum(e["rating"] for e in rated) / len(rated), 1) if rated else None,
            "avgMinutes": round(sum(minutes) / len(minutes), 1) if minutes else None,
            "comments": [{"text": e["comment"], "rating": e["rating"], "mission": e.get("mission") or e.get("sim")}
                         for e in reversed(rated) if e.get("comment")][:8],
            "selfAssessment": {"count": len(latest_sa), "avg": {k: round(sum(v) / len(v), 2) for k, v in sa_avg.items()}},
            "lowest": sorted(([k, round(sum(v) / len(v), 1), len(v)] for k, v in by_mission.items()), key=lambda x: x[1])[:5],
        },
    }
