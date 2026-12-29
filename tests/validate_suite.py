#!/usr/bin/env python3
"""Check the offline suite, optional exported quizzes and publication metadata.

Requires Python 3.9+ and Node.js 18+. Uses only standard libraries.
This command never downloads files. See tests/check_live.py for the opt-in online check.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from zipfile import ZipFile, BadZipFile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
FAMILY_GUIDES = {"Family-guide.pdf", "Guia-familiar.pdf"}
EDTECH_KITS = {
    "edtech/Engine-and-pump.zip": FAMILY_GUIDES | {
        "Engine-lab.html", "Pump-lab.html", "Engine-investigation.pdf", "Pump-investigation.pdf",
    },
    "edtech/Home-learning-pilot.zip": FAMILY_GUIDES | {"Home-learning.html"},
    "edtech/Engineering-kit.zip": FAMILY_GUIDES | {
        "Workshop.html", "Maker-space.html", "Free-build.html",
        "Workshop-investigation.pdf", "Maker-challenges.pdf", "Build-challenges.pdf",
    },
}
EDTECH_FILES = {"edtech/" + member for members in EDTECH_KITS.values() for member in members}
EDTECH_PAGES = {name for name in EDTECH_FILES if name.endswith(".html")}
REQUIRED = EDTECH_PAGES | {
    "index.html",
    "tools/plain-language-translator.html",
    "tools/interactive-lesson-builder.html",
    "tools/stem-concept-visualizer.html",
    "tools/grant-budget-planner.html",
    "tools/worksheet-builder.html",
    "tools/bilingual-notice-builder.html",
    "tools/community-survey-analyzer.html",
    "docs/teacher-guide.html",
    "docs/nonprofit-guide.html",
}
PRINT_FILES = {name for name in EDTECH_FILES if name.endswith(".pdf")} | {
    "assets/print/community-guide.pdf",
    "assets/print/exit-tickets.pdf",
    "assets/print/teacher-guide.pdf",
    "assets/print/water-cycle-key.pdf",
    "assets/print/water-cycle-large-print.pdf",
    "assets/print/water-cycle.pdf",
}
ASSET_TAGS = {"script", "img", "iframe", "embed", "audio", "video", "source", "track", "image"}
NETWORK_CODE = re.compile(
    r"\b(?:fetch|importScripts|WebSocket|EventSource|XMLHttpRequest|sendBeacon|Worker|SharedWorker)\s*\("
    r"""|\bimport\s*\(|(?<!['"\x60])\bimport\s*(?:['"]|[\w{*][^;\r\n]{0,200}?\bfrom\s*['"])|\bfrom\s*['"]https?://"""
)
CSS_URL = re.compile(r"""(?:@import\b|url\s*\(\s*['"]?(?!data:))""", re.I)
REFERENCE_ATTRS = ("for", "aria-labelledby", "aria-describedby", "aria-controls", "aria-errormessage")
SITE = "https://graytomas11-crypto.github.io/open-public-good-tools/"
REPO = "https://github.com/graytomas11-crypto/open-public-good-tools"
ARCHIVE = REPO + "/archive/refs/heads/main.zip"
SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


LEARN = ROOT / "edtech" / "learn"
RELEASES = REPO + "/releases/download/"
STUDIO_EDITION = 48
STUDIO_FILE = f"EdTech-Studio-{STUDIO_EDITION}.zip"
STUDIO_PAGE = LEARN / "studio" / "Home-learning.html"
STUDIO_ROUTES = frozenset({"blocks", "bloques", "maps", "mapa", "lift", "elevador", "rain", "huerto", "skills"})
FINDER = STUDIO_PAGE.with_name("Explore.html")
QUICK_KIT = STUDIO_PAGE.with_name("Try-a-week.zip")
QUICK_HASH = QUICK_KIT.with_suffix(".sha256")
KIT_MANIFEST = ROOT / "edtech" / "checksums.txt"


def kit_url(name):
    tag = f"studio-{STUDIO_EDITION}" if name == STUDIO_FILE else "edtech-2026-12-28"
    return RELEASES + tag + "/" + name


def lesson_kits():
    files = {}
    for line in KIT_MANIFEST.read_text().splitlines():
        match = re.fullmatch(r"([0-9a-f]{64})  ([a-zA-Z0-9-]+\.zip)", line)
        if not match or match[2] in files:
            raise ValueError("invalid or duplicate kit checksum")
        files[match[2]] = match[1]
    if {f for f in files if f.startswith("EdTech-Studio-")} != {STUDIO_FILE}:
        raise ValueError("expected exactly the current Studio kit")
    if len(files) != 30:
        raise ValueError("expected 30 library downloads")
    return files


class Document(HTMLParser):
    """Collect facts without executing the document or loading its resources."""

    def __init__(self, path: Path):
        super().__init__(convert_charrefs=True)
        self.path = path
        self.counts: Counter[str] = Counter()
        self.ids: set[str] = set()
        self.links: list[str] = []
        self.refs: list[tuple[str, str, int]] = []
        self.meta: dict[str, str] = {}
        self.title = ""
        self.footer = ""
        self.footer_links: list[str] = []
        self.scripts: list[tuple[str, str, int]] = []
        self.problems: list[str] = []
        self.in_footer = False
        self.active = ""
        self.data = ""
        self.kind = ""
        self.start = 0
        self.inputs = 0
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def check(self, ok, why, line=None):
        if not ok:
            self.problems.append((f"line {line}: " if line else "") + why)

    def handle_starttag(self, tag, attrs):
        a = {key: value or "" for key, value in attrs}
        line = self.getpos()[0]
        self.check(len(a) == len(attrs), f"duplicate attribute on <{tag}>", line)
        self.counts[tag] += 1
        if "id" in a:
            identifier = a["id"]
            self.check(identifier and identifier not in self.ids, f"missing or duplicate ID {identifier!r}", line)
            self.ids.add(identifier)
        for key in REFERENCE_ATTRS:
            for ref in a.get(key, "").split():
                self.refs.append((key, ref, line))
        for key in a:
            self.check(not key.startswith("on"), f"inline handler {key} bypasses script checks", line)
        if "style" in a:
            self.check(not CSS_URL.search(a["style"]), "external style dependency", line)
        if tag == "main" and a.get("id"):
            self.main_id = a["id"]
        if tag == "html":
            self.check(bool(a.get("lang", "").strip()), "missing document language", line)
        if tag == "meta":
            key = (a.get("name") or a.get("property") or a.get("http-equiv") or "").lower()
            if key:
                self.check(key not in self.meta, f"duplicate metadata {key}", line)
                self.meta[key] = a.get("content", "").strip()
                self.check(key != "refresh", "automatic redirection", line)
        if tag in {"input", "textarea", "select"} and a.get("type") != "hidden":
            self.inputs += 1
            self.check(a.get("aria-label", "").strip() or a.get("aria-labelledby", "").strip(),
                       f"<{tag}> needs an ARIA label", line)
        if tag == "footer":
            self.in_footer = True
        if tag == "a":
            href = a.get("href", "").strip()
            self.check(href and href != "#", "empty navigation target", line)
            self.links.append(href)
            if self.in_footer:
                self.footer_links.append(href)
        if tag == "use":
            target = a.get("href", a.get("xlink:href", ""))
            self.check(target.startswith("#"), "SVG reference must stay inside this file", line)
            self.refs.append(("SVG href", target[1:], line))
        if tag in ASSET_TAGS:
            for key in ("src", "srcset", "poster", "href", "xlink:href"):
                if key in a:
                    self.check(tag != "script" and a[key].startswith("data:") and key != "srcset",
                               f"<{tag}> depends on {key}={a[key]!r}", line)
        if tag == "link":
            self.check(a.get("rel") == "icon" and a.get("href", "").startswith("data:"),
                       "<link> must not depend on a URL or another file", line)
        self.check(tag not in {"base", "object", "iframe", "embed"}, f"disallowed embedded dependency <{tag}>", line)
        if tag in {"script", "style", "title"}:
            self.active, self.data, self.kind, self.start = tag, "", a.get("type", "").lower(), line

    def handle_data(self, data):
        if self.active:
            self.data += data
        if self.in_footer:
            self.footer += data

    def handle_endtag(self, tag):
        if tag == "footer":
            self.in_footer = False
        if tag != self.active:
            return
        if tag == "title":
            self.title = self.data.strip()
        elif tag == "style":
            self.check(not CSS_URL.search(self.data), "CSS must use only inline resources", self.start)
        elif tag == "script":
            self.scripts.append((self.kind, self.data, self.start))
        self.active = ""

    def inspect(self, published=False, student=False):
        for tag in ("html", "main", "title", "h1"):
            self.check(self.counts[tag] == 1, f"expected exactly one <{tag}>")
        for tag in ("header", "nav", "footer", "style"):
            self.check(self.counts[tag], f"missing <{tag}>")
        self.check(self.title and "viewport" in self.meta, "missing title text or viewport")
        self.check(not self.active, f"unclosed block {self.active}")
        self.check("connect-src 'none'" in self.meta.get("content-security-policy", ""),
                   "missing offline connection policy")
        self.check("#" + getattr(self, "main_id", "main") in self.links, "missing skip link")
        for key, ref, line in self.refs:
            self.check(ref in self.ids, f"{key} points to missing ID {ref}", line)

        self.check(self.scripts, "missing inline script")
        classic = []
        for n, (kind, source, line) in enumerate(self.scripts, 1):
            if kind in ("application/json", "application/ld+json"):
                try:
                    json.loads(source)
                except ValueError as err:
                    self.check(False, f"invalid JSON data in block {n}: {err}", line)
                continue
            self.check(kind in ("", "text/javascript", "application/javascript", "module"),
                       f"unrecognized script type {kind}", line)
            self.check(not NETWORK_CODE.search(source) and not (kind == "module" and re.search(r"\bimport\b", source)), f"possible network dependency in script {n}", line)
            cmd = ["node", "--check"]
            if kind == "module":
                cmd += ["--input-type=module"]
            else:
                classic.append(source)
            checked = subprocess.run(cmd + ["-"], input=source, text=True, capture_output=True)
            self.check(checked.returncode == 0, f"script {n} syntax error\n{checked.stderr[:600]}", line)
        if len(classic) > 1:
            checked = subprocess.run(["node", "--check", "-"], input="\n;\n".join(classic),
                                     text=True, capture_output=True)
            self.check(checked.returncode == 0, f"conflicting script declarations\n{checked.stderr[:600]}")
        if student:
            self.check("student-data" in self.ids and "practice-engine" in self.ids,
                       "student file lacks practice payload or engine")
            self.check({"author", "lesson-model", "lesson-app", "teacher"}.isdisjoint(self.ids),
                       "export contains teacher controls")
        if published:
            if not student:
                relative = self.path.relative_to(ROOT).as_posix()
                url = SITE + ("" if relative == "index.html" else relative)
                for key in ("description", "og:title", "og:description", "og:type", "og:url", "og:image", "og:image:alt", "robots"):
                    self.check(self.meta.get(key), f"missing {key}")
                self.check(self.meta.get("og:title") == self.title, "Open Graph title differs from title")
                self.check(len(self.meta.get("description", "")) >= 60, "description is too short")
                self.check(self.meta.get("og:description") == self.meta.get("description"), "description mismatch")
                self.check(self.meta.get("og:type") == "website", "wrong Open Graph type")
                self.check(self.meta.get("og:url") == url, f"wrong public URL, expected {url}")
                self.check(self.meta.get("robots") == "index, follow", "unexpected indexing policy")
                if "og:image" in self.meta:
                    image = self.meta["og:image"]
                    self.check(image.startswith(SITE) and (ROOT / image[len(SITE):]).is_file()
                               and self.meta.get("og:image:alt"), "missing social preview or its text alternative")
            self.check(REPO in self.footer_links, "footer is missing the public source link")
            for phrase in ("Free & Open Source", "CC0 / MIT", "Download for Offline Use", "Ctrl+S", "Cmd+S"):
                self.check(phrase in self.footer, f"footer missing {phrase!r}")

    def check_links(self, pages, student):
        paths = set()
        for href in self.links:
            parts = urlsplit(href)
            if parts.scheme or parts.netloc:
                library = self.path == ROOT / "edtech" / "Learn.html"
                self.check(href in {REPO, ARCHIVE} or
                           (library and href in {kit_url(f) for f in lesson_kits()}), f"unexpected external navigation target {href}")
                continue
            self.check(not parts.path.startswith("/") and "\\" not in parts.path,
                       f"deployment-specific link {href}")
            target = (self.path.parent / unquote(parts.path)).resolve() if parts.path else self.path
            if student:
                self.check(target == self.path, f"student export depends on sibling file {href}")
            else:
                self.check(target.is_relative_to(ROOT), f"link escapes project {href}")
            self.check(target.is_file(), f"broken link {href}")
            paths.add(target)
            if parts.fragment:
                fragment = unquote(parts.fragment)
                # Studio opens some lessons from the URL on first load.
                is_route = (target == STUDIO_PAGE and target in pages and fragment in STUDIO_ROUTES
                            and any(f"'#{fragment}'" in code for _, code, _ in pages[target].scripts))
                self.check(is_route or (target in pages and fragment in pages[target].ids),
                           f"unresolved fragment {href}")
        return paths


def application_parts(data):
    # The web copy adds a library link and social metadata around the program.
    parts = []
    for tag in (b"script", b"style"):
        start, end = b"<" + tag + b">", b"</" + tag + b">"
        scope = data.split(b"</head>", 1)[0] if tag == b"style" else data
        if scope.count(start) != 1 or scope.count(end) != 1:
            raise ValueError("expected a single app script and head style sheet")
        parts.append(scope.split(start, 1)[1].split(end, 1)[0])
    return parts


# Each single-page lab kit has a fixed allowlist. Check contents without extracting user-supplied paths.
LAB_KITS = (
    ("particles", "Particle-lab", ("Particle-cards.pdf", "Particulas.pdf", "Particle-guide.pdf", "Particulas-guia.pdf")),
    ("word-lab", "Word-lab", ("Word-cards.pdf", "Tarjetas.pdf", "Word-guide.pdf", "Guia-docente.pdf")),
)



DESK = LEARN / "Start-here.html"
DESK_ZIP = LEARN / "Learning-desk.zip"
DESK_HASH = DESK_ZIP.with_suffix(".sha256")


def desk_problems(package=None, checksum=None):
    """Compare the combined offline kit with the exact three independent releases."""
    import hashlib
    problems = []
    kit = package or DESK_ZIP
    checksum = checksum or DESK_HASH
    files = {"LICENSE": ROOT / "LICENSE", DESK.name: DESK}
    for guide in ("Family-start.pdf", "Inicio-en-familia.pdf"):
        files[guide] = LEARN / guide
    for subdir, stem, booklets in LAB_KITS:
        for name in (stem + ".html", *booklets):
            files[subdir + "/" + name] = LEARN / subdir / name
    studio = ["Home-learning.html", "Explore.html", "Family-guide.pdf", "Guia-familiar.pdf"]
    try:
        line = hashlib.sha256(kit.read_bytes()).hexdigest() + "  " + DESK_ZIP.name + "\n"
        if checksum.read_text(encoding="utf-8") != line:
            problems.append("incorrect learning desk hash")
        with ZipFile(kit) as z, ZipFile(QUICK_KIT) as small:
            expected = list(files) + ["studio/" + key for key in studio] + ["Open-first.txt"]
            if sorted(expected) != sorted(z.namelist()):
                return problems + ["unexpected learning desk files"]
            for f, path in files.items():
                if z.getinfo(f).file_size != path.stat().st_size or z.read(f) != path.read_bytes():
                    problems.append("learning desk differs from " + f)
            for f in studio:
                key = "studio/" + f
                if (z.getinfo(key).file_size > 8 * 1024 * 1024 or
                        z.getinfo(key).file_size != small.getinfo(f).file_size or z.read(key) != small.read(f)):
                    problems.append("learning desk differs from " + key)
            if z.getinfo("Open-first.txt").file_size > 16384:
                problems.append("oversized learning desk introduction")
            else:
                guide = z.read("Open-first.txt").decode("utf-8")
                if not all(s in guide for s in ("Start-here.html", "LICENSE", "Español", "JSON", "private", "privado")):
                    problems.append("incomplete learning desk introduction")
    except (OSError, BadZipFile, UnicodeError, KeyError, RuntimeError) as error:
        problems.append("learning desk check failed " + str(error))
    return problems


def lab_downloads():
    yield DESK_ZIP
    yield DESK_HASH
    for subdir, stem, _ in LAB_KITS:
        for suffix in (".zip", ".sha256"):
            yield LEARN / subdir / (stem + suffix)


def lab_problems(folder, stem, papers, package=None, checksum=None):
    import hashlib
    folder = LEARN / folder
    kit = package or folder / (stem + ".zip")
    checksum = checksum or folder / (stem + ".sha256")
    problems = []
    try:
        expected = hashlib.sha256(kit.read_bytes()).hexdigest() + "  " + stem + ".zip\n"
        if checksum.read_text(encoding="utf-8") != expected:
            problems.append("wrong lab kit hash")
        files = [ROOT / "LICENSE", folder / (stem + ".html")] + [folder / p for p in papers]
        with ZipFile(kit) as z:
            if sorted(z.namelist()) != sorted([f.name for f in files] + ["Open-first.txt"]):
                return problems + ["unexpected lab kit contents"]
            for f in files:
                if z.getinfo(f.name).file_size != f.stat().st_size or z.read(f.name) != f.read_bytes():
                    problems.append("lab kit differs from " + f.name)
            if z.getinfo("Open-first.txt").file_size > 65536:
                problems.append("oversized lab kit introduction")
            else:
                guide = z.read("Open-first.txt").decode("utf-8")
                if any(f.name not in guide for f in files):
                    problems.append("incomplete lab kit introduction")
    except (OSError, BadZipFile, UnicodeError, KeyError, RuntimeError) as error:
        problems.append("lab kit check failed " + str(error))
    return problems
def quick_problems(kit_file=QUICK_KIT, checksum=QUICK_HASH):
    """Check the six-file lesson finder kit without executing its contents."""
    import hashlib
    problems = []
    try:
        expected = hashlib.sha256(kit_file.read_bytes()).hexdigest() + "  " + QUICK_KIT.name + "\n"
        if checksum.read_text(encoding="utf-8") != expected:
            problems.append("quick kit checksum differs")
        with ZipFile(kit_file) as kit:
            files = [FINDER, STUDIO_PAGE, ROOT / "LICENSE",
                     STUDIO_PAGE.with_name("Family-guide.pdf"), STUDIO_PAGE.with_name("Guia-familiar.pdf")]
            if sorted(kit.namelist()) != sorted(["Open-first.txt"] + [f.name for f in files]):
                return problems + ["unexpected, missing or duplicate quick kit files"]
            for f in files:
                if kit.getinfo(f.name).file_size > f.stat().st_size + 4096:
                    problems.append("oversized quick kit member " + f.name)
                    continue
                raw, web = kit.read(f.name), f.read_bytes()
                if f == STUDIO_PAGE:
                    raw, web = application_parts(raw), application_parts(web)
                if raw != web:
                    problems.append("quick kit differs from " + f.name)
            if kit.getinfo("Open-first.txt").file_size > 8192:
                problems.append("oversized quick start")
            else:
                notes = kit.read("Open-first.txt").decode("utf-8")
                if any(s not in notes for s in ("Explore.html", "Home-learning.html", "CUBES-18", "ES-CUBES-18")):
                    problems.append("incomplete quick start")
    except (OSError, BadZipFile, RuntimeError, ValueError) as error:
        problems.append("quick kit check failed " + str(error))
    return problems


def check_edtech_kit(name, source):
    """Check a local path or a downloaded ZIP, including duplicate and nested entries."""
    expected = EDTECH_KITS[name]
    problems = []
    try:
        with ZipFile(source) as kit:
            if sorted(kit.namelist()) != sorted(expected):
                return [f"unexpected, duplicate or missing files in {name}"]
            for member in sorted(expected):
                data = (ROOT / "edtech" / member).read_bytes()
                if kit.getinfo(member).file_size != len(data) or kit.read(member) != data:
                    problems.append(f"{name} differs from published copy of {member}")
    except (OSError, BadZipFile, RuntimeError) as exc:
        problems.append(f"invalid {name}: {exc}")
    return problems


def check_public_files(pages):
    problems = []
    for name in sorted(PRINT_FILES):
        path = ROOT/name
        if not path.is_file():
            problems.append(f"missing printable file: {name}")
            continue
        data = path.read_bytes()
        if not data.startswith(b"%PDF-") or not data.rstrip().endswith(b"%%EOF"):
            problems.append(f"incomplete PDF: {name}")
        if b"/StructTreeRoot" not in data or b"/Marked true" not in data:
            problems.append(f"missing PDF structure tags: {name}")
    problems.extend(quick_problems())
    problems.extend(desk_problems())
    for subdir, stem, papers in LAB_KITS:
        problems.extend(lab_problems(subdir, stem, papers))
    for name in EDTECH_KITS:
        problems.extend(check_edtech_kit(name, ROOT / name))
    library = ROOT / "edtech" / "Learn.html"
    if library not in pages or "edtech/Learn.html" not in pages[ROOT / "index.html"].links:
        problems.append("missing learning library or hub link")
    else:
        downloads = [url for url in pages[library].links if url.startswith(RELEASES)]
        if Counter(downloads) != Counter(kit_url(f) for f in lesson_kits()):
            problems.append("missing or duplicate library downloads")
        for link in ("learn/Start-here.html", "learn/Start-here.html#es"):
            if link not in pages[library].links:
                problems.append(f"missing desk link {link}")
        for file in lab_downloads():
            if file.relative_to(library.parent).as_posix() not in pages[library].links:
                problems.append(f"missing lab link {file.name}")
        for subdir, stem, papers in LAB_KITS:
            for item in (*papers, stem + ".html#es"):
                if "learn/" + subdir + "/" + item not in pages[library].links:
                    problems.append(f"missing lab resource {item}")
        for file in (FINDER, QUICK_KIT, QUICK_HASH):
            if file.relative_to(library.parent).as_posix() not in pages[library].links:
                problems.append(f"missing quick kit link {file.name}")
        if FINDER.relative_to(ROOT).as_posix() not in pages[ROOT / "index.html"].links:
            problems.append("missing finder link on the home page")
        for route in STUDIO_ROUTES:
            href = STUDIO_PAGE.relative_to(library.parent).as_posix() + "#" + route
            if href not in pages[library].links:
                problems.append(f"missing direct Studio link {href}")
        for app in LEARN.rglob("*.html"):
            if app.relative_to(library.parent).as_posix() not in pages[library].links:
                problems.append(f"unlinked activity {app.name}")
        for pdf in LEARN.rglob("*.pdf"):
            data = pdf.read_bytes()
            if not data.startswith(b"%PDF-") or not data.rstrip().endswith(b"%%EOF"):
                problems.append(f"incomplete activity PDF {pdf.name}")
    robots, sitemap = ROOT/"robots.txt", ROOT/"sitemap.xml"
    expected = ["User-agent: *", "Allow: /", "Sitemap: "+SITE+"sitemap.xml"]
    if not robots.is_file() or robots.read_text(encoding="utf-8").strip().splitlines() != expected:
        problems.append("robots.txt must allow crawling and point to the sitemap")
    try:
        tree = ET.parse(sitemap).getroot()
        urls = [e.text for e in tree.findall(f"{SITEMAP_NS}url/{SITEMAP_NS}loc")]
        expected_urls = [SITE+("" if p.name == "index.html" else p.relative_to(ROOT).as_posix()) for p in pages]
        if tree.tag != SITEMAP_NS+"urlset" or Counter(urls) != Counter(expected_urls):
            problems.append("sitemap must contain every public HTML URL exactly once")
    except (OSError, ET.ParseError) as exc:
        problems.append(f"unreadable sitemap: {exc}")
    return problems


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--student", action="append", type=Path, default=[], help="also check a downloaded student HTML file")
    cli.add_argument("--published", action="store_true", help="require metadata, robots.txt, sitemap and footer links")
    args = cli.parse_args()
    if not shutil.which("node"):
        sys.exit("Install Node.js 18+ to check JavaScript syntax.")
    pages = {p.resolve():Document(p.resolve()) for p in sorted(ROOT.rglob("*"))
             if p.is_file() and p.suffix.lower() == ".html" and ".git" not in p.parts}
    published = args.published or (ROOT/"sitemap.xml").exists() or (ROOT/"robots.txt").exists()
    problems = []
    missing = REQUIRED - {p.relative_to(ROOT).as_posix() for p in pages}
    if missing:
        problems.append("missing required pages: "+", ".join(sorted(missing)))
    if published:
        problems.extend(check_public_files(pages))
        for key in ("description", "og:title"):
            if len({d.meta.get(key) for d in pages.values()}) != len(pages):
                problems.append(f"expected a unique {key} for every page")
    for path, doc in list(pages.items())+[(f.resolve(), Document(f.resolve())) for f in args.student]:
        student = path not in pages
        doc.inspect(published, student)
        targets = doc.check_links({path:doc} if student else pages, student)
        if path == ROOT/"index.html":
            if published:
                for name in sorted(PRINT_FILES):
                    doc.check((ROOT/name).resolve() in targets, f"no hub link to {name}")
            for name in sorted(EDTECH_PAGES | set(EDTECH_KITS)):
                doc.check((ROOT/name).resolve() in targets, f"no hub link to {name}")
            for folder in ("tools", "docs"):
                for target in sorted((ROOT/folder).rglob("*")):
                    if target.is_file() and not target.name.startswith("."):
                        doc.check(target.resolve() in targets, f"missing direct link to {target.relative_to(ROOT)}")
        name = path.name if student else path.relative_to(ROOT).as_posix()
        problems.extend(f"{name}: {problem}" for problem in doc.problems)
        print(f"{'FAIL' if doc.problems else 'PASS'} {name} · {len(doc.scripts)} script blocks · "
              f"{doc.inputs} labeled fields · {len(doc.links)} links", flush=True)
    if problems:
        for message in problems:
            print("ERROR",message,file=sys.stderr)
        return 1
    print(f"PASS {len(pages)} pages and {len(args.student)} student exports. "
          + ("Publication metadata checked. " if published else "")+"No external runtime dependencies found.", flush=True)
    for filename in ("test_models.js", "test_phase2.js"):
        model_tests = ROOT/"tests"/filename
        result = subprocess.run(["node", str(model_tests)], cwd=ROOT)
        if result.returncode:
            return result.returncode
    return 0


if __name__ == "__main__":
    sys.exit(main())
