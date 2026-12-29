#!/usr/bin/env python3
"""Opt-in public release check. Anonymous HTTPS GETs only. Run after Pages deploys."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from urllib.request import Request, urlopen
from zipfile import ZipFile
import argparse
import hashlib
import sys

from validate_suite import kit_url, LEARN, lesson_kits, STUDIO_FILE, STUDIO_PAGE
from validate_suite import lab_downloads, QUICK_KIT, QUICK_HASH, application_parts, quick_problems
from validate_suite import ARCHIVE, REPO, ROOT, SITE, REQUIRED, PRINT_FILES, EDTECH_KITS, check_edtech_kit


def fetch(url, limit=12 * 1024 * 1024):
    request = Request(url, headers={"User-Agent": "OpenPublicGoodTools-release-check/1.0",
                                    "Accept-Encoding": "identity", "Cache-Control": "no-cache"})
    with urlopen(request, timeout=90) as reply:
        if reply.status != 200 or not reply.geturl().startswith("https://"):
            raise ValueError("expected HTTPS 200 for " + url)
        content = reply.read(limit)
        if not content or reply.read(1):
            raise ValueError("empty or unexpectedly large response for " + url)
        return content


def public_files():
    paths = {f.relative_to(ROOT).as_posix() for f in ROOT.rglob("*.html") if ".git" not in f.parts}
    paths |= REQUIRED | PRINT_FILES | set(EDTECH_KITS) | {"robots.txt", "sitemap.xml",
        "assets/preview.png", "edtech/preview.png", "edtech/reading.md"}
    paths.add("edtech/checksums.txt")
    paths.update(f.relative_to(ROOT).as_posix() for f in (QUICK_KIT, QUICK_HASH))
    paths.update(f.relative_to(ROOT).as_posix() for f in LEARN.rglob("*.pdf"))
    paths.update(f.relative_to(ROOT).as_posix() for f in lab_downloads())
    return sorted(paths)


def verify_page(item):
    route, local = item
    source = (ROOT/local).read_bytes()
    remote = fetch(SITE+route, len(source))
    if remote != source:
        checksum = hashlib.sha256(remote).hexdigest()[:12]
        raise ValueError(f"{route or '/'} differs from the local release (live SHA-256 begins {checksum})")
    if local in EDTECH_KITS:
        problems = check_edtech_kit(local, BytesIO(remote))
        if problems:
            raise ValueError(", ".join(problems))
    return f"PASS {route or '/'} · {len(remote):,} bytes"


def verify_archive():
    if b"open-public-good-tools" not in fetch(REPO):
        raise ValueError("repository page is not public")
    files = set(public_files()) | {"README.md", "LICENSE", ".nojekyll", ".gitignore", "PUBLIC_DISTRIBUTION_KIT.md"}
    files.update("tests/"+f.name for f in (ROOT/"tests").iterdir() if f.is_file() and f.suffix in {".py", ".js", ".md"})
    archive = fetch(ARCHIVE, sum((ROOT/f).stat().st_size for f in files) + 2_000_000)
    with ZipFile(BytesIO(archive)) as bundle:
        entries = [entry.filename for entry in bundle.infolist() if not entry.is_dir()]
        names = set(entries)
        if len(entries) != len(names):
            raise ValueError("duplicate files in the public ZIP")
        expected = {"open-public-good-tools-main/"+name for name in files}
        if names != expected:
            raise ValueError("unexpected or missing ZIP files: "+", ".join(sorted(names ^ expected)))
        for local in sorted(files):
            member = "open-public-good-tools-main/"+local
            if bundle.getinfo(member).file_size != (ROOT/local).stat().st_size or bundle.read(member) != (ROOT/local).read_bytes():
                raise ValueError(f"download mismatch for {local}")
    return f"PASS public repository and ZIP · {len(files)} files compared"


def verify_lesson_kit(item):
    name, digest = item
    data = fetch(kit_url(name), 70_000_000)
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("different library kit: " + name)
    with ZipFile(BytesIO(data)) as z:
        if name == STUDIO_FILE:
            page = STUDIO_PAGE.read_bytes()
            if len(set(z.namelist())) != len(z.namelist()) or "00-Start.html" not in z.namelist():
                raise ValueError("invalid Studio archive")
            source = z.read("Home-learning.html")
            if application_parts(source) != application_parts(page):
                raise ValueError("online and offline Studio implementations differ")
            with ZipFile(QUICK_KIT) as quick:
                if source != quick.read(STUDIO_PAGE.name):
                    raise ValueError("full and quick Studio programs differ")
            for pdf in STUDIO_PAGE.parent.glob("*.pdf"):
                if z.read(pdf.name) != pdf.read_bytes():
                    raise ValueError("Studio print material differs: " + pdf.name)
        if z.testzip():
            raise ValueError("corrupt library kit: " + name)
    return f"PASS {name} · SHA-256 and ZIP integrity"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pages-only", action="store_true", help="skip repository and archive checks")
    args = parser.parse_args()
    failures = quick_problems()
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = [pool.submit(verify_page, (route, route or "index.html")) for route in [""]+public_files()]
        if not args.pages_only:
            jobs.append(pool.submit(verify_archive))
            jobs.extend(pool.submit(verify_lesson_kit, item) for item in lesson_kits().items())
        for job in jobs:
            try:
                print(job.result())
            except Exception as err:
                failures.append(str(err))
    for failure in failures:
        print("FAIL " + failure, file=sys.stderr)
    if failures:
        return 1
    print("PASS live files match this checkout. This does not test search ranking or indexing.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
