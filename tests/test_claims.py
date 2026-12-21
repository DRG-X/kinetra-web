"""Marketing must fail closed when a claim lacks passing evidence."""

import unittest
from unittest.mock import patch

import claims


class ClaimTest(unittest.TestCase):
    def render(self, body, status="Pending", title="RosLens"):
        ledger = (
            "| M0.4 | Detect a recorded fault | Passed. Fixture verified. |\n"
            f"| M1.4 | Nav2 CPU and soak | {status} |\n"
        )
        with patch.object(claims.Path, "read_text", return_value=ledger):
            return claims.evidence_pages({"index.html": (title, body)})

    def test_performance_phrases_need_their_own_evidence(self):
        for claim in [
            "LIGHTWEIGHT",
            "light-weight",
            "light<strong>weight</strong>",
            "under&nbsp;5%",
            "Below <strong>5.0 %</strong>",
            "less than five percent",
            "&lt; 5%",
            'aria-label="Under 5 percent"',
        ]:
            with self.subTest(claim=claim), self.assertRaisesRegex(ValueError, "M1.4"):
                self.render(f"{claim} [[M0.4]]")
        with self.assertRaisesRegex(ValueError, "M1.4"):
            self.render("[[M0.4]]", title="Lightweight diagnostics")
        with self.assertRaisesRegex(ValueError, "M1.4"):
            self.render("Lightweight [[M0.4]]", "Passed.")
        self.assertIn(
            "evidence.html#m1-4",
            self.render("Under 5% [[M1.4]]", "Passed.")["index.html"][1],
        )

    def test_reject_missing_invalid_or_pending_evidence(self):
        for marker in ["[[M9.4]]", "[[M0.4, M1.4]]", "[[M1.4]]", ""]:
            with self.subTest(marker=marker), self.assertRaises(ValueError):
                self.render(f"RosLens checks graph faults. {marker}")
        with self.assertRaises(ValueError):
            self.render("[[M1.4]]", "PassedOver")

    def test_reject_ambiguous_evidence(self):
        with self.assertRaisesRegex(ValueError, "Ambiguous"):
            self.render("[[M1.4]]", "Pending |\n| M1.4 | Other gate | Passed.")

    def test_passed_claim_displays_criterion_only(self):
        pages = self.render("Recorded diagnosis [[M0.4]]")
        self.assertIn("Detect a recorded fault", pages["evidence.html"][1])
        self.assertNotIn("Fixture verified", str(pages))
        self.assertNotIn("Nav2 CPU", str(pages))
