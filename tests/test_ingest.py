import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("ingest_pipeline", ROOT / "pipelines" / "ingest.py")
ingest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ingest)


class FileNameTest(unittest.TestCase):
    def kind_and_slug(self, name):
        rest, kind = ingest.slug_and_kind(Path(name))
        return kind, ingest.match_slug(rest) or ingest.default_slug(rest)

    def test_english_files(self):
        self.assertEqual(self.kind_and_slug("Onboarding - vacation.pptx"), ("deck", "vacation"))
        self.assertEqual(self.kind_and_slug("Commentary - WS team manual.docx"), ("commentary", "ws-team-manual"))

    def test_czech_files_as_downloaded(self):
        self.assertEqual(self.kind_and_slug("Komentář - dovolená.docx"), ("commentary", "vacation"))
        self.assertEqual(self.kind_and_slug("Shrnutí - hromadná dovolená.pptx"), ("summary", "company-wide-holiday"))
        self.assertEqual(self.kind_and_slug("Komentář - řešení problémů a konfliktů v týmu.docx"),
                         ("commentary", "problem-and-conflict-resolution-in-the-team"))

    def test_czech_files_with_mangled_names(self):
        # some uploads replace every accented letter and space with "_"
        self.assertEqual(self.kind_and_slug("e5434177-Koment___-_dovolen_.docx"), ("commentary", "vacation"))
        self.assertEqual(self.kind_and_slug("74677f9b-Shrnut__-__e_en__probl_m__a_konflikt__v_t_mu.pptx"),
                         ("summary", "problem-and-conflict-resolution-in-the-team"))
        self.assertEqual(self.kind_and_slug("05f68642-Koment___-_p_edv_no_n__setk_n__s_t_mem.docx"),
                         ("commentary", "pre-christmas-team-meeting"))

    def test_unrelated_files_are_skipped(self):
        self.assertIsNone(ingest.slug_and_kind(Path("Hackathon_New_leader_onboarding_Intro.pptx")))


class HintTest(unittest.TestCase):
    def test_hints_are_hidden_on_screen(self):
        self.assertEqual(ingest.without_hints("Plán se dělá v aplikaci eNepřítomnost [é nepřítomnost]."),
                         "Plán se dělá v aplikaci eNepřítomnost.")

    def test_hint_replaces_the_word_for_the_voice(self):
        self.assertEqual(ingest.spoken("v aplikaci eNepřítomnost [é nepřítomnost] v lednu"), "v aplikaci é nepřítomnost v lednu")
        self.assertEqual(ingest.spoken("Workshop [vorkšop] týmový manuál"), "vorkšop týmový manuál")

    def test_two_word_names(self):
        self.assertEqual(ingest.spoken("na ŠKODA Space [škoda spejs] v části"), "na škoda spejs v části")


if __name__ == "__main__":
    unittest.main()


class SelfAssessmentTest(unittest.TestCase):
    def test_every_statement_has_a_known_competency(self):
        import sys
        sys.path.insert(0, str(ROOT / "src"))
        import store
        sa = store.self_assessment()
        if not sa:
            self.skipTest("run make ingest with the Slack workbook in data/raw/ first")
        ids = {c["id"] for c in sa["competencies"]}
        self.assertTrue(all(s["competency"] in ids for s in sa["statements"]))
        self.assertTrue(all(sum(s["competency"] == c for s in sa["statements"]) > 0 for c in ids))
        self.assertTrue(all(s["text"].get("en") for s in sa["statements"]))
