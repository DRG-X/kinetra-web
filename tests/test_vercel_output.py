"""Check generated release routes and static payloads without calling Vercel."""

import json
import os
import re
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from xml.etree import ElementTree

import vercel_output
from launch_settings import PublicLaunch, version

PRODUCTION = {
    "LAUNCH_MODE": "production",
    "SITE_URL": "https://kinatrel.example",
    "PRODUCT_URL": "https://kbeacon.example",
    "RELEASE_REPOSITORY": "example/kbeacon",
    "LEGAL_OPERATOR_NAME": "Example & Robotics",
    "PRIVACY_EMAIL": "privacy@kinatrel.example",
    "SECURITY_EMAIL": "security@kinatrel.example",
    "SUPPORT_EMAIL": "support@kinatrel.example",
    "HOST_LOG_RETENTION": "Example policy",
}


def responses(project, url):
    output = project / ".vercel" / "output"
    for rule in json.loads((output / "config.json").read_text())["routes"]:
        if rule.get("handle") == "filesystem":
            if (output / "static" / url.lstrip("/")).is_file():
                return 200, url
        elif not rule.get("continue") and re.fullmatch(rule["src"], url):
            return rule.get("status", 200), rule.get("dest") or rule["headers"][
                "Location"
            ]
    raise AssertionError(f"No route for {url}")


class VercelOutput(unittest.TestCase):
    def test_missing_public_release_settings(self):
        for name in PRODUCTION.keys() - {"LAUNCH_MODE", "SITE_URL", "PRODUCT_URL"}:
            env = {key: val for key, val in PRODUCTION.items() if key != name}
            with self.subTest(name=name), self.assertRaises(ValueError):
                PublicLaunch.from_env(env, has_origins=True)

    def test_release_payload(self):
        with (
            TemporaryDirectory() as folder,
            patch.dict(
                "os.environ", {"PATH": os.environ["PATH"], **PRODUCTION}, clear=True
            ),
        ):
            dest = Path(folder) / "release"
            vercel_output.build(dest)
            company, product = dest / "company", dest / "product"
            self.assertEqual(responses(company, "/roslens"), (301, "/kbeacon/"))
            self.assertEqual(
                responses(company, "/kbeacon/install/"),
                (301, "https://kbeacon.example/kbeacon/install/"),
            )
            self.assertEqual(responses(product, "/kbeacon/"), (301, "/"))
            self.assertEqual(
                responses(product, "/kbeacon/install"),
                (308, "/kbeacon/install/"),
            )
            self.assertEqual(
                responses(product, "/kbeacon/install/"),
                (200, "/kbeacon/install/index.html"),
            )
            self.assertEqual(responses(product, "/api/waitlist"), (404, "/404.html"))
            self.assertEqual(responses(product, "/nonexistent"), (404, "/404.html"))
            self.assertEqual(responses(product, "/404/"), (404, "/404.html"))
            output = product / ".vercel" / "output"
            self.assertEqual(
                set(path.name for path in output.iterdir()), {"config.json", "static"}
            )
            static = output / "static"
            config = json.loads((output / "config.json").read_text())
            headers = config["routes"][0]["headers"]
            self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
            self.assertNotIn("X-Robots-Tag", headers)
            self.assertFalse((static / "_headers").exists())
            self.assertFalse((static / "_redirects").exists())
            sitemap = ElementTree.parse(static / "sitemap.xml")
            urls = [loc.text for loc in sitemap.iterfind(".//{*}loc")]
            self.assertEqual(len(urls), len(set(urls)))
            self.assertIn("https://kbeacon.example/kbeacon/install/", urls)
            self.assertNotIn("https://kbeacon.example/404/", urls)
            page = (static / "kbeacon/install/index.html").read_text()
            for arch in ("amd64", "arm64"):
                self.assertIn(
                    f"kbeacon-{version()}-linux-{arch}.tar.gz.sigstore.json", page
                )
            self.assertIn(f"release-candidate.yml@refs/tags/v{version()}", page)
            self.assertNotIn('method="post"', page)
            self.assertIn("&amp; Robotics", (static / "privacy/index.html").read_text())

    def test_preview_payload(self):
        with TemporaryDirectory() as folder:
            site = Path(folder)
            (site / "index.html").touch()
            config = vercel_output.routing(site, {}, preview=True)
            self.assertEqual(
                config["routes"][0]["headers"]["X-Robots-Tag"], "noindex, nofollow"
            )
