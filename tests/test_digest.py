import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("digest_pipeline", ROOT / "pipelines" / "digest.py")
digest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(digest)


class DigestTest(unittest.TestCase):
    def setUp(self):
        self.out = digest.build()

    def test_every_module_has_valid_questions(self):
        for jid, journey in self.out["journeys"].items():
            self.assertTrue(journey["modules"], jid)
            for tid, module in journey["modules"].items():
                self.assertTrue(module["questions"], f"{jid}/{tid} has no practice questions")
                for q in module["questions"]:
                    self.assertGreaterEqual(len(q["options"]), 2)
                    self.assertTrue(0 <= q["answer"] < len(q["options"]))
                    self.assertIn("en", q["q"] if isinstance(q["q"], dict) else {"en": q["q"]})

    def test_no_duplicate_questions_in_a_module(self):
        for journey in self.out["journeys"].values():
            for module in journey["modules"].values():
                texts = [q["q"]["en"] for q in module["questions"]]
                self.assertEqual(len(texts), len(set(texts)))

    def test_build_is_deterministic(self):
        again = digest.build()
        self.assertEqual(again["journeys"], self.out["journeys"])


if __name__ == "__main__":
    unittest.main()
