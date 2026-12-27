"""Build two private static trees. Never deploy or send a request."""

import hashlib
import json
import os
import re
import shutil
import subprocess
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import urljoin, urlsplit

import build
from boundaries import check_output, origins
from claims import check_performance, evidence_pages
from launch_settings import PublicLaunch, version
from verify import Page

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "sites"
SOURCE = ROOT / "launch"
RULES = ROOT.parent / "roslens/docs/rules"
HEADERS = """/*
  Content-Security-Policy: default-src 'none'; img-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: microphone=(), camera=(), geolocation=(), payment=()
"""
LOCAL = ("http://127.0.0.1:4173", "http://127.0.0.1:4174")
NAV = {
    "company": {
        "Instruments": "@company/#instruments",
        "Kinex 01": "@company/kinex/",
        "Notes": "@company/notes/",
    },
    "product": {
        "Demo": "@product/#demo",
        "Rules": "@product/rules/",
        "Pricing": "@product/pricing/",
        "Install": "@product/kbeacon/install/",
    },
}
LISTS = {
    "pro": "KBeacon Pro availability notices",
    "kbeacon-updates": "KBeacon updates",
    "kinex": "Kinex 01 notices",
}


def template(name, **values):
    return Template((SOURCE / f"{name}.html").read_text()).substitute(values)


def signup(key):
    deleting = key == "delete"
    action = "/api/waitlist" + ("/delete" if deleting else "")
    label = "Request deletion" if deleting else "Request notice"
    consent = (
        ""
        if deleting
        else f"""<input type="hidden" name="list" value="{key}">
    <label><input type="checkbox" name="consent" value="v1" required> I agree to receive {LISTS[key]} by email. I can unsubscribe or request deletion at any time.</label>"""
    )
    return f"""<form id="{key}" class="signup" method="post" action="{action}"><fieldset disabled>
    <legend>{label}</legend>
    <label>Email address<input type="email" autocomplete="email" name="email" required maxlength="254"></label>
    <label class="trap" aria-hidden="true">Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
    {consent}<p>Preview only. This form is disabled. <a href="/privacy/">Privacy</a></p>
    <button type="submit" disabled>{label}</button></fieldset></form>"""


def standard(title, body):
    return (
        title,
        f'<article class="wrap essay"><h1>{escape(title)}</h1>{body}</article>',
    )


def common(public=None):
    pages = {
        "notes/": standard(
            "Engineering notes",
            '<p class="label">ROS 2 · QoS</p><h2><a href="/notes/reliability/">Why a visible topic stays silent →</a></h2><p>Read the publisher’s offer and the subscriber’s request in a recorded graph. [[M0.4]]</p>',
        ),
        "notes/reliability/": standard(
            "Why a visible topic stays silent",
            build.ARTICLE.replace("index.html#demo", "@product/#demo"),
        ),
        "contact/": standard(
            "Contact Kinatrel", build.CONTACT.replace("{{product}}", "KBeacon")
        ),
        "press/": standard(
            "Press",
            '<p>Kinatrel builds instruments and augmentations. KBeacon is a local diagnostics tool for ROS 2. We are preparing the private beta. [[BETA.3 WEB.7]]</p><p><a href="/contact/">Prepare a press inquiry →</a></p>',
        ),
        "security/": standard(
            "Security",
            "<p>Keep the dashboard on loopback. Restrict access to snapshots and reports. Review every external integration and remove credentials and private topic data before sharing evidence. [[WEB.9]]</p><h2>Report a vulnerability</h2><p>Follow SECURITY.md in the reviewed checkout. Private intake is pending. Keep sensitive details out of public issues and contact drafts.</p>",
        ),
        "terms/": standard(
            "Terms",
            "<p>This website is provided for information. No support or availability is guaranteed. Do not use it for safety decisions or submit confidential data.</p><p>The planned local beta is licensed under Apache-2.0, provided as is without warranties or conditions except as required by law or agreed in writing. See LICENSE and third-party notices in the distribution. The software license does not grant rights to site content or branding. [[BETA.3]]</p>",
        ),
        "trademarks/": standard(
            "Trademarks",
            "<p>Kinatrel, KBeacon and Kinex 01 identify Kinatrel’s work. Use descriptive references without implying endorsement. The Apache-2.0 license does not grant permission to use these marks for branding. [[BETA.3]]</p><p>ROS and related marks belong to their respective owners. Kinatrel is independent of Open Robotics.</p>",
        ),
        "privacy/": standard(
            "Privacy",
            """<h2>Website</h2><p>Private preview. No analytics, tracking cookies or third-party scripts. Your contact draft stays in this browser. The hosting provider may process connection data to deliver and protect the site. [[WEB.9]]</p>
    <h2>Notice lists</h2><p>Collection is off. If activated, Kinatrel will use your email to confirm your choice and send the notices you select. Our hosting and email processors will handle delivery. We will record your email, selected list, time and consent wording version. Unconfirmed requests expire after 24 hours and are removed on the next cleanup. Confirmed entries remain until you unsubscribe, request deletion or the list closes.</p><p>Each update will include an unsubscribe link. Request deletion across all lists below. A verified channel for access, correction and complaints is pending.</p>"""
            + signup("delete")
            + """<h2>Local product</h2><p>The dashboard starts on loopback. Deterministic analysis works offline. Measurements can receive message contents. Protect files, topic names and graph metadata. Review what an external client or model provider may transmit before enabling it. [[M1.8 WEB.9]]</p>""",
        ),
        "404/": standard(
            "Page not found",
            '<p>Try the <a href="/">home page</a> or <a href="@product/kbeacon/install/">open the KBeacon quickstart</a>. [[BETA.1]]</p>',
        ),
    }

    if public:
        operator = escape(public.operator)
        privacy, security, support = (
            escape(value) for value in (public.privacy, public.security, public.support)
        )
        pages.update(
            {
                "privacy/": standard(
                    "Privacy policy",
                    f"""<h2>Website</h2><p>{operator} operates the Kinatrel and KBeacon websites. Vercel serves the pages and processes connection data such as IP addresses and requests for hosting and security. Hosting log retention: {escape(public.log_retention)}. The pages use no analytics or signup forms. The contact draft stays in your browser until you choose to send a message. [[WEB.9]]</p>
                <h2>Local software</h2><p>The dashboard listens on loopback. Deterministic checks work offline. Saved observations, workspace paths and reports may contain sensitive information. Optional provider requests and connected clients can transmit selected data. Review each provider’s practices before connecting it. [[M1.8 WEB.9]]</p>
                <h2>Contact</h2><p>Ask about data handling or request access, correction or deletion at <a href="mailto:{privacy}">{privacy}</a>.</p>""",
                ),
                "terms/": standard(
                    "Terms of use",
                    f"""<p>{operator} provides this website for informational purposes. Submit only material you are authorized to share. Website content and brand assets remain subject to their respective rights.</p>
                <p>KBeacon is for development and diagnostics. Its distribution contains the Apache-2.0 license and third-party notices. The Apache-2.0 terms govern your use of the software. Do not rely on KBeacon for safety-critical monitoring or operational decisions. [[BETA.3 WEB.7]]</p>""",
                ),
                "security/": standard(
                    "Security",
                    f"""<p>Run the dashboard on loopback, restrict access to saved evidence and keep credentials out of reports. [[WEB.9]]</p>
                <h2>Report privately</h2><p>Send the version, platform and a description using synthetic or redacted data to <a href="mailto:{security}">{security}</a>.</p>""",
                ),
            }
        )
        title, contact = pages["contact/"]
        pages["contact/"] = (
            title,
            contact.replace(
                "</article>",
                f'<p>Send your draft or ask for help at <a href="mailto:{support}">{support}</a>.</p></article>',
            ),
        )
        pages["press/"] = standard(
            "Press",
            '<p>Kinatrel builds instruments and augmentations. KBeacon is a local diagnostics tool for ROS 2. [[BETA.3 WEB.7]]</p><p><a href="/contact/">Contact Kinatrel →</a></p>',
        )
    return pages


def rule_pages():
    pages = {}
    items = []
    approved = json.loads((SOURCE / "rule-excerpts.json").read_text())
    for path in sorted(RULES.glob("*.md")):
        if not re.fullmatch("[A-Z0-9]+-[0-9]{3}", path.stem):
            continue
        code = path.stem
        source = path.read_text().strip()
        title, paragraph, *_ = source.split("\n\n")
        if hashlib.sha256(
            (title + "\n\n" + paragraph).encode()
        ).hexdigest() != approved.get(code):
            raise ValueError(f"Reverify BETA.2 excerpt for {code}")
        name = title.removeprefix("# ").removeprefix(code).lstrip(" ·—:-")
        if not title.startswith("# " + code):
            raise ValueError(title)
        slug = "rules/" + code.lower() + "/"
        body = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", paragraph).replace(
            "RosLens", build.PRODUCT_NAME
        )
        pages[slug] = standard(
            code + " · " + name,
            "<p>"
            + escape(body.replace("`", ""))
            + ' [[BETA.2]]</p><p><a href="/rules/">← Rule catalog</a></p>',
        )
        items.append(
            f'<a href="/{slug}"><code>{code}</code><span>{escape(name)}</span>↗</a>'
        )
    if len(items) != 80:
        raise ValueError("Reverify BETA.2")
    pages["rules/"] = standard(
        "Rule catalog",
        '<p>80 diagnostic rule pages. [[BETA.2]]</p><label hidden>Search by ID or symptom<input type="search" id="filter"></label><span role="status" id="results"></span><div class="catalog">'
        + "".join(items)
        + "</div>",
    )
    return pages


def capture(which):
    path = f"captures/{which}-dark.png"
    citation = "BETA.4"
    alt = "KBeacon dashboard · " + which
    return f'<figure class="product-image"><img loading="lazy" src="/assets/{path}" alt="{alt}"><figcaption>{alt} [[{citation}]]</figcaption></figure>'


def arm_stage(original):
    stage = re.search('<figure class="stage".*?</figure>', original, re.S)[0]
    return re.sub("<button [^>]*data-pause.*?</button>", "", stage, flags=re.S).replace(
        "assets/", "/assets/"
    )


def installation(public):
    release_version = version()
    downloads = (
        template(
            "download",
            version=release_version,
            base=f"{public.github}/releases/download/{public.tag}",
            identity=f"{public.github}/.github/workflows/release-candidate.yml@refs/tags/{public.tag}",
            release=f"{public.github}/releases/tag/{public.tag}",
            source=f"{public.github}/blob/{public.tag}",
        )
        if public
        else "<p>Release downloads are pending. Use a reviewed local checkout for this preview. [[BETA.3]]</p>"
    )
    return template("install", downloads=downloads, version=release_version)


def product(output, public=None):
    original = build.home(build.render_demo(output))
    demo = (
        re.search('<section id="demo".*?</section>', original, re.S)[0]
        .replace("article.html", "/notes/reliability/")
        .replace("The topic is there.<br>Where’s the data?", "Change one policy.")
    )
    family = {
        "QOS-001": "Incompatible reliability",
        "TF-003": "Stale transform",
        "TIME-001": "Mixed clocks",
        "NET-001": "Isolated domains",
        "DEP-010": "Parameter mismatch",
        "BAG-001": "Recording gap",
    }
    families = (
        "".join(
            f'<a href="/rules/{key.lower()}/"><code>{key}</code><span aria-hidden="true"><i></i><i></i></span>{value} ↗</a>'
            for key, value in family.items()
        )
        + "<small>[[BETA.2]]</small>"
    )
    install = installation(public)
    story = template(
        "story",
        stage=arm_stage(original),
        demo=demo,
        families=families,
        install=install,
        first=capture("findings"),
        second=capture("graph"),
    )
    page = ("KBeacon · ROS 2 diagnostics", story)
    return {
        "": page,
        "kbeacon/install/": standard(
            "Run KBeacon locally",
            ("" if public else "<h2>Installation</h2>")
            + install
            + """<h2>Troubleshoot and uninstall</h2>
<p>If the browser does not open, visit the loopback address printed by the command. If port 7777 is in use, pass a free port with <code>roslens demo --port 7778</code>. For live discovery, confirm the ROS environment, domain and middleware with <code>roslens setup</code>. [[BETA.1 M1.1]]</p>
<p>Stop the server, then remove the installation directory you selected. Keep or remove saved observations separately. The default live database is <code>.lens/observations.sqlite3</code> in the workspace where you ran the CLI. <a href="/privacy/">Local data handling</a> · <a href="/contact/">Support</a>.</p>"""
            + ("" if public else signup("kbeacon-updates")),
        ),
        "pricing/": standard(
            "Free and Pro",
            """<h2>Free</h2><p>Free local beta with all rules, CLI, TUI, VS Code and MCP. The local build supports reviewed provider requests with your own key. Compatible endpoints are experimental. [[BETA.7 BETA.3 M2.8 M2.3 M1.7 BETA.2]]</p><a class="jump" href="/kbeacon/install/">Read the quickstart ↗</a>
    <h2>Pro</h2><p>No paid or hosted plan is available. [[BETA.3]]</p>"""
            + ("" if public else signup("pro"))
            + '<p>Evaluating for a team? <a href="/contact/">Talk to us →</a></p>',
        ),
        "changelog/": standard(
            "Changelog",
            (
                f'<h2>KBeacon {version()} beta</h2><p><a href="{public.github}/releases/tag/{public.tag}">Release notes and assets</a> [[BETA.1]]</p>'
                if public
                else '<h2>Unreleased beta</h2><p>Compare a reliability error and a healthy graph with the Linux wheel demo. [[BETA.1]]</p><p>Browse the <a href="/rules/">rule catalog</a>. [[BETA.2]]</p>'
            ),
        ),
        **rule_pages(),
    }


def company(public=None):
    joint = '<img class="joint" src="/assets/joint.svg" width="920" height="680" alt="Concept illustration of a robotic joint with a glowing encoder ring">'
    return {
        "": (
            build.COMPANY,
            template(
                "company",
                dashboard=capture("findings"),
                joint=joint,
                kinex_link="View concept" if public else "Request notice",
            ),
        ),
        "kinex/": standard(
            "KINEX 01 — in development",
            f'<div class="kinex-teaser">{joint}<div><p class="label">Augmentation [[BETA.3]]</p>{"" if public else signup("kinex")}</div></div>',
        ),
        "kbeacon/": standard(
            "KBeacon",
            '<p>Investigate a silent ROS 2 topic. [[M0.4]]</p><a class="jump" href="@product/">Trace the fault ↗</a>',
        ),
    }


def anchors(links):
    return "".join(f'<a href="{url}">{label}</a>' for label, url in links.items())


def render(brand, addresses, public, output):
    dest = output / brand
    release = bool(public)
    base = addresses[brand]
    company_page = brand == "company"
    brandname = build.COMPANY if company_page else build.PRODUCT_NAME
    assets = dest / "assets"
    assets.mkdir(parents=True)
    for item in [
        "geist.woff2",
        "geist-license.txt",
        "kinatrel.svg",
        "site.css",
        "favicon.png",
        "manipulator.png",
        "manipulator-704.png",
    ] + (["joint.svg"] if company_page else []):
        shutil.copy(ROOT / "assets" / item, assets / item)
    if company_page:
        for item in [
            "sequence.css",
            "sequence-layout.js",
            "field.webp",
            "field-720.webp",
        ]:
            shutil.copy(SOURCE / item, assets / item)
    for item in ["launch.css", "react-bits-license.txt"]:
        shutil.copy(SOURCE / item, assets / item)
    for which in ["findings"] if company_page else ["findings", "graph"]:
        name = re.search('src="/assets/([^"]+)"', capture(which))[1]
        (assets / name).parent.mkdir(exist_ok=True)
        shutil.copy(ROOT / "assets" / name, assets / name)
        if which == "findings":
            og = base + "/assets/" + name
    pages = evidence_pages(
        {
            **(company(public) if company_page else product(dest, public)),
            **common(public),
        }
    )
    pages["evidence/"] = pages.pop("evidence.html")
    links = {
        "Contact": "/contact/",
        "Notes": "/notes/",
        "Press": "/press/",
        "Install": "@product/kbeacon/install/",
        "Changelog": "@product/changelog/",
        "Security": "/security/",
        "Privacy": "/privacy/",
        "Terms": "/terms/",
        "Trademarks": "/trademarks/",
        "Evidence": "/evidence/",
    }
    urls = []
    for route, (title, body) in pages.items():
        canonical = base + "/" + route
        description = (
            "Kinatrel builds instruments and augmentations to extend human capability in the physical world."
            if company_page
            else "Trace a recorded ROS 2 reliability mismatch from topic to endpoint policies."
        )
        if route:
            description = f"{title} · {brandname}"
        index = release and route != "404/"
        if index and canonical not in urls:
            urls.append(canonical)
        meta = (
            f'<link rel="canonical" href="{canonical}">'
            if index
            else '<meta name="robots" content="noindex,nofollow">'
        )
        if release:
            meta += f'<meta property="og:image" content="{og}"><meta property="og:url" content="{canonical}">'
        if not company_page and not route:
            data = {
                "@context": "https://schema.org",
                "@type": "SoftwareApplication",
                "name": "KBeacon",
                "applicationCategory": "DeveloperApplication",
                "operatingSystem": "Linux",
                "softwareVersion": version(),
                "description": description,
            }
            meta += f'<script type="application/ld+json">{json.dumps(data)}</script>'
        logo = (
            f'<a href="/" class="mark"><span aria-hidden="true"></span>{brandname}</a>'
        )
        opening = ""
        if company_page and not route:
            stage = arm_stage(build.home("")).replace(
                'fetchpriority="high"', 'loading="lazy"'
            )
            joint = (ROOT / "assets/joint.svg").read_text()
            opening = template("sequence", stage=stage, joint=joint)

        document = template(
            "layout",
            opening=opening,
            sequence='<link rel="preload" as="image" href="/assets/field-720.webp" media="(max-aspect-ratio: 1/1), (max-width: 700px)" fetchpriority="high"><link rel="stylesheet" href="/assets/sequence.css"><script type="module" src="/assets/sequence.mjs"></script>'
            if opening
            else "",
            motion=""
            if opening
            else '<button type="button" class="motion" data-pause hidden>Pause motion</button>',
            brand=brand,
            site_name=brandname,
            title=escape(title + (" · " + brandname if route else "")),
            description=escape(description),
            logo=logo,
            meta=meta,
            body=body,
            footer=build.COMPANY if company_page else f"A {build.COMPANY} product",
            navigation=anchors(NAV[brand]),
            links=anchors(links),
        )
        document = document.replace("evidence.html#", "/evidence/#").replace(
            "{{product}}", "KBeacon"
        )
        for key, address in addresses.items():
            document = document.replace(
                "@" + key + "/", ("/" if key == brand else address + "/")
            )
        check_performance(document, set())
        output = dest / route / "index.html"
        output.parent.mkdir(exist_ok=True, parents=True)
        output.write_text(document)
        if route == "404/":
            shutil.copy(output, dest / "404.html")
    (dest / "_headers").write_text(HEADERS)
    (dest / "robots.txt").write_text(
        "User-agent: *\n"
        + (
            "Allow: /\nSitemap: " + base + "/sitemap.xml\n"
            if release
            else "Disallow: /\n"
        )
    )
    (dest / "sitemap.xml").write_text(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join("<url><loc>" + url + "</loc></url>" for url in urls)
        + "</urlset>"
    )
    (dest / "llms.txt").write_text(
        "# "
        + brandname
        + "\n\n"
        + "\n".join(
            f"- [{title}]({base}/{route})"
            for route, (title, _) in pages.items()
            if route != "404/"
        )
        + "\n"
    )
    (dest / "_redirects").write_text(
        "".join(
            f"{source} {target} 301\n{source}/ {target} 301\n"
            for source, target in redirects(brand, addresses).items()
        )
    )
    subprocess.run(["node", "launch/hero.mjs", str(dest)], cwd=ROOT, check=True)
    check_output(dest)


def redirects(brand, addresses):
    product_site = brand == "product"
    overview = "/" if product_site else "/kbeacon/"
    install = ("" if product_site else addresses["product"]) + "/kbeacon/install/"
    result = {
        path: target
        for alias in ("/roslens", "/ros-lens")
        for path, target in ((alias, overview), (alias + "/install", install))
    }
    if product_site:
        result["/kbeacon"] = "/"
    else:
        result["/kbeacon/install"] = install
    return result


def verify(addresses, output=OUT):
    pages = {}
    files = set()
    for key, base in addresses.items():
        root = output / key
        for path in root.rglob("*"):
            if path.is_file():
                url = (
                    base
                    + "/"
                    + path.relative_to(root).as_posix().removesuffix("index.html")
                )
                files.add(url)
                if path.suffix == ".html":
                    parser = Page()
                    document = path.read_text()
                    parser.feed(document)
                    if parser.headings != 1:
                        raise ValueError(url)
                    pages[url] = parser
    for url, page in pages.items():
        for link in page.links:
            target = urlsplit(urljoin(url, link))
            if target.scheme == "mailto" or (
                target.hostname == "github.com" and target.scheme == "https"
            ):
                continue
            if (
                target.path in ["/api/waitlist", "/api/waitlist/delete"]
                and link == target.path
            ):
                continue
            path = target._replace(fragment="").geturl()
            if path not in files or (
                target.fragment and target.fragment not in pages[path].ids
            ):
                raise ValueError((url, link))
    print(f"Checked {len(pages)} documents including host fallback pages")


def main(output=None):
    output = output or OUT
    pair = origins(os.environ)
    public = PublicLaunch.from_env(os.environ, has_origins=bool(pair[0]))
    if pair[0] and pair[0].lower() == pair[1].lower():
        raise ValueError("Use distinct addresses")
    addresses = dict(zip(NAV, pair if pair[0] else LOCAL, strict=True))
    if output.exists():
        shutil.rmtree(output)
    for key in addresses:
        render(key, addresses, public, output)
    verify(addresses, output)
    return addresses, public


if __name__ == "__main__":
    main()
