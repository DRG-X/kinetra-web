"""Static origin validation, bundle budget and embargo checks."""

import hashlib
import html
import re
import subprocess
import unicodedata
from pathlib import Path
from urllib.parse import unquote

JS_LIMIT = 32 * 1024
DENIED = set(Path(__file__).with_name("embargo.sha256").read_text().splitlines())
DOMAIN = re.compile(
    r"https://(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}/?", re.I | re.ASCII
)


def origins(env):
    site, product = env.get("SITE_URL"), env.get("PRODUCT_URL")
    if site is None and product is None:
        return None, None
    if not all(value and DOMAIN.fullmatch(value) for value in (site, product)):
        raise ValueError("Set SITE_URL and PRODUCT_URL together to HTTPS origins")
    return site.rstrip("/"), product.rstrip("/")


def inspect_bytes(data, name=""):
    if Path(name).suffix.lower() in {
        ".map",
        ".stp",
        ".step",
        ".cad",
        ".stl",
        ".iges",
        ".obj",
        ".glb",
        ".sldprt",
        ".3mf",
    }:
        raise ValueError("Restricted asset type")
    raw = name + " " + data.replace(b"\0", b"").decode("utf-8", errors="ignore")
    text = unicodedata.normalize("NFKC", html.unescape(unquote(raw))).casefold()
    if "sourcemappingurl" + "=" in text:
        raise ValueError("Source map reference")
    tokens = re.findall("[a-z]+", text)
    for index, token in enumerate(tokens):
        for phrase in (token, "".join(tokens[index : index + 2])):
            if hashlib.sha256(phrase.encode()).hexdigest() in DENIED:
                raise ValueError("Restricted text in source, metadata or filename")


def check_output(root):
    size = 0
    for path in root.rglob("*"):
        if path.is_symlink():
            raise ValueError("Symlinks are not deployable")
        if path.is_file():
            inspect_bytes(path.read_bytes(), str(path.relative_to(root)))
            if path.suffix.lower() in {".js", ".mjs"}:
                size += path.stat().st_size
    if size > JS_LIMIT:
        raise ValueError(f"JavaScript budget exceeded ({size} bytes)")
    print(f"Static JavaScript {size}/{JS_LIMIT} bytes")


def history():
    def git(*args):
        return subprocess.check_output(["git", *args])

    if git("rev-parse", "--is-shallow-repository").strip() != b"false":
        raise ValueError("A full clone is required for the history check")
    inspect_bytes(git("log", "--all", "--format=%B", "--name-only", "-z"))
    for row in git("rev-list", "--objects", "--all").splitlines():
        oid = row.split()[0].decode()
        if git("cat-file", "-t", oid).strip() == b"blob":
            inspect_bytes(
                git("cat-file", "blob", oid),
                row.partition(b" ")[2].decode(errors="ignore"),
            )


if __name__ == "__main__":
    history()
