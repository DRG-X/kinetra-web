"""Verify the built preview and its local fixture evidence."""

import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

from build import DIST, main


class Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []
        self.ids: set[str] = set()
        self.headings = 0
        self.robots = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.headings += tag == "h1"
        attributes = dict(attrs)
        if tag == "meta" and attributes.get("name") == "robots":
            self.robots = attributes.get("content")
        for key, value in attrs:
            if key in {"src", "href", "action"} and value:
                self.links.append(value)
            if key == "srcset" and value:
                self.links.extend(
                    asset.strip().split()[0] for asset in value.split(",")
                )
            if key == "id" and value:
                assert value not in self.ids
                self.ids.add(value)


def verify(dist: Path, *, release_metadata: bool = False) -> None:
    pages = {}
    for path in dist.glob("*.html"):
        page = Page()
        rendered = path.read_text(encoding="utf-8")
        assert "roslens" not in rendered.casefold(), path
        assert "Not affiliated with or endorsed by Open Robotics" in rendered, path
        assert "never actuates a robot" in rendered, path
        page.feed(rendered)
        assert page.headings == 1, path
        assert "navigation" in page.ids, path
        assert "main" in page.ids
        assert page.robots == (None if release_metadata else "noindex,nofollow"), path
        pages[path.name] = page
    assert set(pages) == {
        "index.html",
        "product.html",
        "live.html",
        "recordings.html",
        "workspace.html",
        "docs.html",
        "privacy.html",
        "contact.html",
        "changelog.html",
        "blog.html",
        "article.html",
        "evidence.html",
    }
    for name, page in pages.items():
        if name != "evidence.html":
            assert any(ref.startswith("evidence.html#") for ref in page.links), name
        for ref in page.links:
            target = urlsplit(ref)
            assert not target.scheme and not target.netloc, ref
            if target.path:
                assert (dist / target.path).is_file(), ref
            if target.fragment:
                assert target.fragment in pages[target.path or name].ids, ref
    for asset in ("arm.mjs", "geist.woff2", "geist-license.txt", "manipulator.png"):
        assert (dist / "assets" / asset).stat().st_size > 0, asset
    fixture = json.loads((dist / "assets" / "demo.json").read_text(encoding="utf-8"))
    for data in fixture.values():
        assert [item["kind"] for item in data["endpoints"]] == ["pub", "sub"]
    assert fixture["fault"]["result"]["id"] == "QOS-001"
    assert fixture["healthy"]["result"] is None
    profiles = {
        item["kind"]: item["reliability"] for item in fixture["fault"]["endpoints"]
    }
    assert profiles == {"pub": "best_effort", "sub": "reliable"}
    assert fixture["healthy"]["score"] > fixture["fault"]["score"]
    expected = "Allow" if release_metadata else "Disallow"
    assert (dist / "robots.txt").read_text(
        encoding="utf-8"
    ) == f"User-agent: *\n{expected}: /\n"
    print("Verified twelve pages, local assets, navigation and both recorded scenarios")


if __name__ == "__main__":
    main()
    verify(DIST)
