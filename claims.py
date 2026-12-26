"""Render scopes for market-facing claims verified in the acceptance ledger."""

import re
import unicodedata
from html import escape, unescape
from pathlib import Path

ACCEPTANCE = (
    Path(__file__).resolve().parents[1] / "kinetra-internal" / "docs" / "ACCEPTANCE.md"
)
MARKER = re.compile(r"\[\[((?:[A-Z]+\d*\.\d+)(?: [A-Z]+\d*\.\d+)*)\]\]")
ROW = re.compile(r"^\| ([A-Z]+\d*\.\d+) \| (.+?) \| (.+?) \|$", re.MULTILINE)


PERFORMANCE = re.compile(
    r"\blight[\s‐‑–-]*weight\b|(?:\bunder|\bbelow|\bless\s+than|<|≤)"
    r"\s*(?:5(?:\.0+)?|five)\s*(?:%|percent\b)",
    re.IGNORECASE,
)


def check_performance(content: str, citations: set[str]) -> None:
    """Require a verified M1.4 citation even if some other claim passed."""
    decoded = unicodedata.normalize("NFKC", unescape(content))
    visible = re.sub(r"</?[A-Za-z][^>]*>", "", decoded)
    if "M1.4" not in citations and (
        PERFORMANCE.search(decoded) or PERFORMANCE.search(visible)
    ):
        raise ValueError("Observer performance claims require passing M1.4 evidence")


def evidence_pages(pages: dict[str, tuple[str, str]]) -> dict[str, tuple[str, str]]:
    rows = {}
    for identifier, criterion, status in ROW.findall(
        ACCEPTANCE.read_text(encoding="utf-8")
    ):
        if identifier in rows:
            raise ValueError(f"Ambiguous acceptance evidence for {identifier}")
        rows[identifier] = (criterion, status)
    included: dict[str, str] = {}
    numbers: dict[str, int] = {}

    def links(match: re.Match[str]) -> str:
        results = []
        for identifier in match[1].split():
            criterion, status = rows.get(identifier, ("", ""))
            if not re.match(r"Passed\b", status):
                raise ValueError(
                    f"Marketing claim requires passing acceptance evidence for {identifier}"
                )
            slug = identifier.lower().replace(".", "-")
            # Present the approved capability under its current name and documented CLI alias.
            included[identifier] = (
                re.sub(r"\b(?:Kinetra|Kyntra)\b", "Kinatrel", criterion, flags=re.I)
                .replace("RosLens", "KBeacon")
                .replace(
                    "installed lens and roslens commands", "installed lens command"
                )
                .replace(
                    "`pipx install roslens`", "offline wheel installation with pipx"
                )
            )
            number = numbers.setdefault(identifier, len(numbers) + 1)
            results.append(
                f'<a href="evidence.html#{slug}" aria-label="{identifier}" '
                f'title="{escape(included[identifier])}"><span aria-hidden="true">[{number}]</span></a>'
            )
        return '<span class="claim-evidence">' + "".join(results) + "</span>"

    resolved = {}
    for name, (title, html) in pages.items():
        rendered = MARKER.sub(links, html)
        if "[[" in rendered or "]]" in rendered or not MARKER.search(html):
            raise ValueError(f"Missing or malformed claim markers on {name}")
        citations = {item for group in MARKER.findall(html) for item in group.split()}
        check_performance(title + " " + rendered, citations)
        resolved[name] = (title, rendered)
    content = "".join(
        f'<section id="{identifier.lower().replace(".", "-")}">'
        f"<h2>[{numbers[identifier]}] {escape(identifier)}</h2>"
        f"<p>{escape(criterion.replace(chr(96), ''))}</p></section>"
        for identifier, criterion in included.items()
    )
    check_performance(content, set(included))
    resolved["evidence.html"] = (
        "Acceptance evidence",
        '<section class="shell text-page"><h1>Acceptance evidence</h1>'
        '<p class="lead">Passing acceptance criteria for the capabilities shown in this preview.</p>'
        + content
        + "</section>",
    )
    return resolved
