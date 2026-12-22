"""Protect the static origin split, claims gate and disabled preview forms."""

import unittest
from unittest.mock import patch

import launch
from claims import evidence_pages


class Launch(unittest.TestCase):
    def test_dual_origin(self):
        with patch.dict(
            "os.environ",
            {"SITE_URL": "https://site.example", "PRODUCT_URL": "https://site.example"},
        ):
            with self.assertRaisesRegex(ValueError, "distinct"):
                launch.main()

    def test_static_forms(self):
        for key, subject in launch.LISTS.items():
            form = launch.signup(key)
            self.assertIn(f"I agree to receive {subject} by email.", form)
            self.assertIn('name="consent" value="v1" required', form)
            self.assertNotIn(" checked", form)
            self.assertIn('name="website"', form)
            self.assertIn("<fieldset disabled>", form)
        self.assertIn("/api/waitlist/delete", launch.signup("delete"))

    def test_rule_count_is_verified(self):
        with patch.object(launch, "RULES") as rules:
            rules.glob.return_value = []
            with self.assertRaisesRegex(ValueError, "BETA.2"):
                launch.rule_pages()

    def test_unreviewed_rule_text_fails_even_with_same_id(self):
        with patch.object(launch, "RULES") as rules:
            rule = rules.joinpath.return_value
            rule.stem = "QOS-001"
            rule.read_text.return_value = "# QOS-001 · Example\n\nAn unsupported claim."
            rules.glob.return_value = [rule]
            with self.assertRaisesRegex(ValueError, "excerpt for QOS-001"):
                launch.rule_pages()

    def test_evidence_is_required(self):
        pages = launch.company()
        self.assertIn("/assets/captures/findings-dark.png", pages[""][1])
        title, body = pages["kinex/"]
        with self.assertRaisesRegex(ValueError, "claim markers"):
            evidence_pages({"kinex/": (title, body.replace("[[BETA.3]]", ""))})
