import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import boundaries


class Boundaries(unittest.TestCase):
    def test_origins(self):
        pair = {
            "SITE_URL": "https://example.org",
            "PRODUCT_URL": "https://app.example.org/",
        }
        self.assertEqual(
            boundaries.origins(pair), ("https://example.org", "https://app.example.org")
        )
        self.assertEqual(boundaries.origins({}), (None, None))
        for value in (
            "http://example.org",
            "https://u@example.org",
            "https://a/b",
            "https://a?test",
            "https://a#",
        ):
            with self.assertRaises(ValueError):
                boundaries.origins(dict(pair, SITE_URL=value))
        with self.assertRaises(ValueError):
            boundaries.origins({"SITE_URL": "https://example.org"})

    def test_hidden_content(self):
        with patch.object(
            boundaries, "DENIED", {hashlib.sha256(b"samplehint").hexdigest()}
        ):
            for text in [
                b"<!-- sample-hint -->",
                b'alt="Sample%20Hint"',
                b"sample&#95;hint",
                b"sample\x00hint",
            ]:
                with self.assertRaises(ValueError):
                    boundaries.inspect_bytes(text)
            with self.assertRaises(ValueError):
                boundaries.inspect_bytes(b"", "sampleHint.png")

    def test_output(self):
        with tempfile.TemporaryDirectory() as d:
            file = Path(d) / "widget.js"
            file.write_bytes(b"x" * boundaries.JS_LIMIT)
            boundaries.check_output(Path(d))
            file.write_bytes(file.read_bytes() + b"x")
            with self.assertRaises(ValueError):
                boundaries.check_output(Path(d))
            file.write_bytes(b"")
            for suffix in (".map", ".stp", ".cad"):
                with self.assertRaises(ValueError):
                    boundaries.inspect_bytes(b"", "asset" + suffix)
