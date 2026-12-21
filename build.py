"""Build the separate KINETRA marketing preview and fixture demo."""

import json
import os
import shutil
from argparse import ArgumentParser
from html import escape
from pathlib import Path
from string import Template

from lens_core.diagnostics import health_report
from lens_core.models import Snapshot
from lens_core.rules import evaluate_snapshot

from boundaries import check_output, origins
from claims import check_performance, evidence_pages

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
COMPANY = "KINETRA"
PRODUCT_NAME = "RosLens"
NAV = {
    "product.html": "Product",
    "docs.html": "Documentation",
    "blog.html": "Engineering notes",
}

WORDMARK = f"""<a href="index.html" class="wordmark" aria-label="{COMPANY}">
  <svg aria-hidden="true" viewBox="0 0 32 28" fill="currentColor">
    <path d="M0 28V0h7.5v12.8L20.3 0H30L8 22v6zM12.5 21l5.1-5.1L30 28H19.5z"/>
  </svg>{COMPANY}</a>"""
ARROW = """<svg aria-hidden="true" class="arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor"
  stroke-width="1.6"><path d="M2 10H18M11 3l7 7-7 7"/></svg>"""


def template(name: str, **content: str) -> str:
    html = (ROOT / "templates" / name).read_text(encoding="utf-8")
    return Template(html).substitute(
        company=COMPANY, product=PRODUCT_NAME, arrow=ARROW, **content
    )


def layout(title: str, current: str, body: str, *, release_metadata: bool) -> str:
    nav = "".join(
        f'<a href="{path}"'
        + (' aria-current="page"' if path == current else "")
        + f">{label}</a>"
        for path, label in NAV.items()
    )
    robots_meta = (
        "" if release_metadata else '<meta name="robots" content="noindex,nofollow">'
    )
    parent, section = "index.html", COMPANY
    if current in {"live.html", "recordings.html", "workspace.html"}:
        parent, section = "product.html", NAV["product.html"]
    elif current == "article.html":
        parent, section = "blog.html", NAV["blog.html"]
    context = ""
    if current != "index.html":
        context = f"""<div class="shell context">
          <a href="{parent}">{section}</a><span aria-hidden="true">/</span>{escape(title)}
          <svg aria-hidden="true" viewBox="0 0 120 30" fill="none" stroke="currentColor">
            <path d="M0 15h25l4-5 5 10 6-18 6 26 5-13h8l5-6 8 12 5-6h43"/>
          </svg></div>"""
    return template(
        "layout.html",
        title=escape(title),
        robots=robots_meta,
        wordmark=WORDMARK,
        nav=nav,
        context=context,
        body=body.replace("{{product}}", PRODUCT_NAME),
    )


def page(title: str, subtitle: str, section: str) -> str:
    return f'<section class="shell text-page"><h1>{title}</h1><p class="lead">{subtitle}</p>{section}</section>'


def preview_image(
    filename: str = "dashboard.webp",
    alt: str = "{{product}} dashboard showing the ROS 2 fixture graph and endpoint findings.",
    caption: str = "Dashboard capture from the isolated ROS 2 fixture.",
    dimensions: tuple[int, int] = (1440, 900),
) -> str:
    if not (ROOT / "assets" / filename).is_file():
        return ""
    width, height = dimensions
    responsive = (
        'srcset="assets/dashboard-720.webp 720w, assets/dashboard.webp 1440w" '
        'sizes="(max-width: 480px) calc(100vw - 2rem), (max-width: 850px) calc(100vw - 3rem), '
        '(max-width: 1296px) calc(100vw - 6rem), 1200px"'
        if filename == "dashboard.webp"
        else ""
    )
    return f"""<figure class="product-image"><img src="assets/{escape(filename)}" width="{width}" height="{height}"
      alt="{escape(alt)}" loading="lazy" {responsive}>
      <figcaption>{escape(caption)} {"[[M3.4]]" if filename == "bag-evidence.webp" else "[[WEB.7]]"}</figcaption></figure>"""


def home(captures: str) -> str:
    return template("home.html", dashboard=preview_image(), captures=captures)


PRODUCT = """<div class="sections">
<section><h2>Live diagnostics</h2><p>Inspect discovered nodes, topics, endpoint policies, transforms, and recent logs from the local agent. [[M1.1 WEB.7]]</p><a href="live.html">Explore graph diagnostics</a></section>
<section><h2>Recording analysis</h2><p>Index MCAP or SQLite recordings. Follow a measured value back to its topic, field, and time range. [[M3.4 LAUNCH.7]]</p><a href="recordings.html">Explore recording analysis</a></section>
<section><h2>Workspace and regression</h2><p>Compare supported Python and C++ topic declarations with a recorded graph. Check a scenario capture against a reviewed baseline. [[M2.1 WEB.8 M4.1]]</p><a href="workspace.html">Explore workspace tools</a></section>
</div><h2>Where this fits</h2><ul class="use-cases">
<li><strong>Simulation bring-up</strong> Check which nodes and endpoints are present when a launch appears to start cleanly. [[M0.3 WEB.7]]</li>
<li><strong>Driver integration</strong> Compare the message type and QoS policy at a publisher and subscriber. [[M0.4]]</li>
<li><strong>Bug triage</strong> Preserve the graph observation or attach an offline recording report to an incident. [[M0.3 M3.5]]</li></ul>"""
LIVE = """<section><h2>Read the published and requested policies</h2><p>Select a topic in the dashboard graph to see which endpoints were discovered and how their QoS policies compare. Follow a finding to the observed policy values. [[M0.4 WEB.7]]</p><a href="index.html#demo">Compare the two recorded graphs</a></section>
<section><h2>Inspect the wider graph</h2><p>Open a node’s services and action interfaces, search transform frames, or inspect the latest logs and rates the observer has collected. [[WEB.7]]</p></section>
<section><h2>Reproduce a finding offline</h2><p>Run Doctor on a saved snapshot and export the evidence in JSON or SARIF. Use the exit code to flag the result in a script. [[WEB.7]]</p><a href="docs.html#diagnose">Run the fixture quickstart</a></section>"""
RECORDINGS = """<section><h2>Locate an interval</h2><p>Index a local MCAP or SQLite rosbag2 recording. Use message counts, gaps, and rates to narrow the timeline, then plot a numeric field. [[M3.2 LAUNCH.7]]</p></section>
<section><h2>Ask for a measured value</h2><p>Ask a supported question about a topic or a numeric field. The answer cites the observations used in its calculation. Select the evidence to focus the cited interval. [[M3.4]]</p></section>
<section><h2>Export a slice or an incident report</h2><p>Download a field and time range as CSV or Parquet with integer nanosecond timestamps. Export a self-contained HTML incident report for offline review. [[WEB.10 M3.5]]</p><a href="docs.html#recording">Try the sample recording</a></section>"""
WORKSPACE = """<section><h2>Compare source and runtime</h2><p>Scan a workspace for package manifests and ROS declarations in Python and C++. Compare supported static endpoints with a captured graph and inspect the source anchors. [[M2.1 WEB.8]]</p></section>
<section><h2>Review a source change</h2><p>Preview a scaffold and review its diff before applying. An undo token restores the original file bytes. Migration previews link detected API changes to their release documentation. [[M2.7 M4.5 M4.6]]</p></section>
<section><h2>Check a regression</h2><p>Compare scenario reports with a reviewed baseline to identify changed topic rates, timing, and findings. Save SARIF, JUnit, or Markdown for review. [[M4.1]]</p><a href="docs.html">Open the source checkout quickstart</a></section>"""
DOCS = """<ol class="instructions">
<li><h2>Set up the source checkout</h2><p>Use Python 3.12, uv and Node.js 24. [[M0.1]] Run these commands at the repository root.</p><pre tabindex="0" aria-label="Checkout setup commands"><code>make setup
npm run build --prefix packages/web</code></pre></li>
<li id="diagnose"><h2>Diagnose a recorded fixture</h2><p>The healthy fixture returns exit code 0. The injected mismatch returns exit code 1 at the default error threshold. [[M0.4 WEB.7]]</p><pre tabindex="0" aria-label="Diagnostic commands"><code>uv run --locked lens doctor --snapshot fixtures/snapshots/jazzy-fastrtps-healthy.json
uv run --locked lens doctor --snapshot fixtures/snapshots/jazzy-fastrtps-qos_001.json --format json</code></pre></li>
<li><h2>Open a local dashboard</h2><p>Start with the recorded fixture. Visit the loopback address printed by the server. [[M1.1]]</p><pre tabindex="0" aria-label="Dashboard command"><code>uv run --locked lens server --snapshot fixtures/snapshots/jazzy-fastrtps-qos_001.json</code></pre></li>
<li id="recording"><h2>Explore a sample recording</h2><p>Generate a disposable bag, ask for a measured value, and export a numeric field. [[M3.4 WEB.10]]</p><pre tabindex="0" aria-label="Recording analysis commands"><code>uv run --locked python fixtures/bags/generate.py artifacts/sample-bags
uv run --locked lens bag ask artifacts/sample-bags/sample.mcap 'When was the first /status message?'
uv run --locked lens bag slice artifacts/sample-bags/sample.mcap artifacts/status.csv --fields /status:data</code></pre></li>
</ol><p>ROS 2 observations stay within the environment you choose. Read the <a href="privacy.html">privacy and security notes</a> before capturing diagnostics. [[WEB.9]]</p>"""
PRIVACY = """<section><h2>Local processing</h2><p>The recorded demo loads fixtures bundled with this site. This preview uses no third-party scripts, analytics, cookies, or external submission endpoint. [[WEB.9]]</p></section>
<section><h2>Product diagnostics</h2><p>The diagnostic server binds to the loopback interface by default. Its local SQLite database can contain topic names, logs, parameters, and graph evidence. Use captures with data you are permitted to inspect and share. [[WEB.9]]</p></section>
<section><h2>Optional local diagnostics</h2><p>Usage and browser error counts are off by default. The dashboard stores only opted-in counters in this browser. Clear them or turn collection off in Settings. [[LAUNCH.10]]</p></section>
<section><h2>Remote agent connections</h2><p>Agent ingestion requires a bearer token. Use TLS or an SSH tunnel for remote connections. [[WEB.9]] Keep credentials and robot telemetry out of published captures.</p></section>"""
CONTACT = """<form id="feedback-form" data-product="{{product}}" method="dialog" class="draft-form">
<p>This form creates a draft you can copy. It won’t send your message or add you to a waitlist. [[WEB.9]]</p>
<label for="kind">Request type</label><select id="kind" name="kind"><option>Early access</option><option>Contact</option><option>Feedback</option></select>
<label for="details">Workflow or scenario</label><textarea name="details" id="details" rows="5" maxlength="2000" required placeholder="For example, reproducing a QoS mismatch in simulation"></textarea>
<button class="button primary" type="submit">Prepare draft</button>
<noscript><p>Turn on JavaScript to prepare a draft in this browser.</p></noscript>
<section id="draft-output" hidden><label for="draft">Review your draft</label><textarea readonly id="draft" rows="6"></textarea>
<button class="button quiet" type="button" id="copy-draft">Copy draft</button></section><p id="draft-status" role="status"></p>
</form>"""
ARTICLE = """<p>Two endpoints can appear on the same topic and still fail to exchange data. The message type can match while the publisher’s offered reliability falls short of the subscription’s requested reliability. [[M0.4]]</p>
<h2>What the fixture shows</h2><p>The publisher on <code>/fixture_qos</code> offers <code>BEST_EFFORT</code>. The subscriber requests <code>RELIABLE</code>. Rule <code>QOS-001</code> records both profiles before reporting an error. [[M0.4]]</p>
<h2>Read the evidence</h2><p>Compare with the healthy capture. {{product}} checks observed endpoint metadata and reports the explicit reliability mismatch. Check the other QoS policies when you investigate a different graph. [[M0.4]]</p>
<p><a href="index.html#demo">Compare the two captures</a></p>"""


def render_demo(output: Path) -> str:
    captures = ROOT.parent / "roslens" / "fixtures" / "snapshots"
    examples = {}
    for label, case, topic in (
        ("fault", "qos_001", "/fixture_qos"),
        ("healthy", "healthy", "/chatter"),
    ):
        snapshot = Snapshot.model_validate_json(
            (captures / f"jazzy-fastrtps-{case}.json").read_bytes()
        )
        report = health_report(snapshot, evaluate_snapshot(snapshot))
        result = next(
            (finding for finding in report.findings if finding.rule_id == "QOS-001"),
            None,
        )
        examples[label] = dict(
            topic=topic,
            distro=snapshot.ros_distro,
            rmw=snapshot.rmw,
            score=report.score,
            result={"id": result.rule_id, "summary": result.summary}
            if result
            else None,
            endpoints=[
                {
                    "kind": endpoint.kind,
                    "node": node.fqn,
                    "reliability": endpoint.qos.reliability,
                }
                for node in snapshot.nodes
                for endpoint in node.endpoints
                if endpoint.topic == topic
            ],
        )
        examples[label]["endpoints"].sort(key=lambda row: row["kind"] != "pub")
    payload = json.dumps(examples, indent=2)
    (output / "assets" / "demo.json").write_text(payload + "\n", encoding="utf-8")
    return escape(payload)


def main(output: Path = DIST, *, release_metadata: bool = False) -> None:
    site, product = origins(os.environ)
    output.mkdir(parents=True, exist_ok=True)
    shutil.copytree(ROOT / "assets", output / "assets", dirs_exist_ok=True)
    shutil.copyfile(ROOT.parent / "roslens" / "install.sh", output / "install.sh")
    pages = {
        "index.html": ("ROS 2 diagnostics", home(render_demo(output))),
        "product.html": (
            "Product",
            page(
                "{{product}} for ROS 2",
                "Start with a running robot, a recorded bag, or a workspace. Follow the evidence behind each finding. [[WEB.7 M3.4 WEB.8]]",
                PRODUCT + preview_image(),
            ),
        ),
        "live.html": (
            "Live diagnostics",
            page(
                "Follow a finding into the graph",
                "See the nodes, topics, transforms, and observed profiles behind a ROS 2 finding. [[WEB.7]]",
                LIVE + preview_image(),
            ),
        ),
        "recordings.html": (
            "Recording analysis",
            page(
                "Find the evidence in a recording",
                "Inspect a local rosbag2 timeline, ask for a measured value, and save the incident evidence. [[M3.4 M3.5]]",
                RECORDINGS
                + preview_image(
                    "bag-evidence.webp",
                    "{{product}} dashboard with a local recording question and its exact timeline evidence.",
                    "The dashboard answers a question from the generated sample bag.",
                    (1207, 881),
                ),
            ),
        ),
        "workspace.html": (
            "Workspace and regression",
            page(
                "Link source changes to observed behavior",
                "Compare a supported workspace with the observed graph and investigate changes across scenario runs. [[WEB.8 M4.1]]",
                WORKSPACE,
            ),
        ),
        "docs.html": (
            "Documentation",
            page(
                "Quickstart",
                "Run a source checkout against a recorded fixture before connecting a local ROS session. [[M1.1 WEB.7]]",
                DOCS,
            ),
        ),
        "privacy.html": (
            "Privacy and security",
            page(
                "Privacy and security",
                "Review how this preview and the diagnostic tool handle observations and credentials.",
                PRIVACY,
            ),
        ),
        "contact.html": (
            "Early access and contact",
            page(
                "Early access",
                "Describe the scenario you want to try with {{product}}.",
                CONTACT,
            ),
        ),
        "changelog.html": (
            "Changelog",
            page(
                "Changelog",
                "Engineering changes in the development build.",
                "<h2>Current preview</h2><ul><li>ROS 2 graph snapshots and offline deterministic diagnostics. [[M0.3 M1.8]]</li><li>Recorded healthy and fault scenarios for a DDS reliability mismatch. [[M0.4]]</li><li>Local MCAP and SQLite questions with timestamped evidence. [[M3.4]]</li><li>ROS scenario comparison and Linux userspace trace import. [[M4.1 M4.7]]</li></ul>",
            ),
        ),
        "blog.html": (
            "Engineering notes",
            page(
                "Engineering notes",
                "Technical walkthroughs from observed ROS 2 behavior.",
                '<article><h2><a href="article.html">Why a ROS 2 topic can be visible and still be silent</a></h2><p>Walk through an endpoint mismatch using a recorded fixture. [[M0.4]]</p></article>',
            ),
        ),
        "article.html": (
            "A visible topic with no connection",
            page(
                "Why a ROS 2 topic can be visible and still be silent",
                "A short investigation of QOS-001 from a real fixture capture. [[M0.4]]",
                ARTICLE,
            ),
        ),
    }
    for script in (output / "assets").rglob("*"):
        if script.suffix in {".js", ".mjs", ".css"}:
            check_performance(script.read_text(encoding="utf-8"), set())
    # Shared chrome and assets have no claim annotations of their own.
    check_performance(
        layout("", "index.html", "", release_metadata=release_metadata), set()
    )
    for name, (title, body) in evidence_pages(pages).items():
        page_html = layout(title, name, body, release_metadata=release_metadata)
        if release_metadata and site:
            origin = (
                site
                if name in {"index.html", "contact.html", "blog.html", "article.html"}
                else product
            )
            path = "" if name in {"index.html", "product.html"} else name
            page_html = page_html.replace(
                "</head>",
                f'<meta property="og:url" content="{origin}/{path}">\n</head>',
            )
        (output / name).write_text(page_html, encoding="utf-8")
    directive = "Allow" if release_metadata else "Disallow"
    (output / "robots.txt").write_text(
        f"User-agent: *\n{directive}: /\n", encoding="utf-8"
    )

    check_output(output)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DIST)
    parser.add_argument(
        "--release-metadata",
        action="store_true",
        help="Prepare reviewable launch metadata for a local audit",
    )
    args = parser.parse_args()
    if args.release_metadata and args.output.resolve() == DIST.resolve():
        parser.error("Use a separate output directory for the release metadata audit")
    main(args.output, release_metadata=args.release_metadata)
