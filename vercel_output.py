"""Prepare the reviewed static sites as two Vercel Build Output API projects."""

import argparse
import json
import re
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

import launch


def routing(site, aliases, *, preview):
    headers = dict(
        line.strip().split(": ", 1) for line in launch.HEADERS.splitlines()[1:]
    )
    if preview:
        headers["X-Robots-Tag"] = "noindex, nofollow"
    routes = [{"src": "/.*", "headers": headers, "continue": True}]
    for source, target in aliases.items():
        routes.append(
            {
                "src": "^" + re.escape(source) + "/?$",
                "status": 301,
                "headers": {"Location": target},
            }
        )
    routes.append(
        {
            "src": r"^/404(?:/|/index\.html|\.html)?$",
            "status": 404,
            "dest": "/404.html",
        }
    )
    for page in sorted(site.rglob("index.html")):
        if page.parent == site / "404":
            continue
        file = "/" + page.relative_to(site).as_posix()
        path = file.removesuffix("index.html")
        duplicates = [re.escape(file)]
        if path != "/":
            duplicates.append(re.escape(path.rstrip("/")))
        routes.extend(
            (
                {
                    "src": "^(?:" + "|".join(duplicates) + ")$",
                    "status": 308,
                    "headers": {"Location": path},
                },
                {"src": "^" + re.escape(path) + "$", "dest": file},
            )
        )
    routes.extend(
        (
            {"handle": "filesystem"},
            {"src": "/.*", "status": 404, "dest": "/404.html"},
        )
    )
    return {"version": 3, "routes": routes}


def build(destination):
    if destination.exists():
        raise ValueError("Use a new directory for Vercel build output")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=destination.parent) as scratch:
        scratch = Path(scratch)
        sites = scratch / "sites"
        addresses, public = launch.main(sites)
        staged = scratch / "prebuilt"
        for brand in addresses:
            site = sites / brand
            output = staged / brand / ".vercel" / "output"
            config = routing(
                site, launch.redirects(brand, addresses), preview=public is None
            )
            shutil.copytree(
                site,
                output / "static",
                ignore=shutil.ignore_patterns("_headers", "_redirects"),
            )
            (output / "config.json").write_text(json.dumps(config, indent=2) + "\n")
        staged.rename(destination)
    print(f"Vercel projects ready in {destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    build(parser.parse_args().destination)
