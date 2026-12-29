#!/usr/bin/env python3
"""Negative controls. Deliberately faulty HTML exists only in a temporary folder."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import validate_suite as suite


class ValidatorTests(unittest.TestCase):
    source = (suite.ROOT / "index.html").read_text(encoding="utf-8")

    def scan(self, text):
        with TemporaryDirectory() as directory:
            path = Path(directory, "fixture.html")
            path.write_text(text, encoding="utf-8")
            doc = suite.Document(path)
            doc.inspect()
            return "\n".join(doc.problems)

    def insert(self, snippet):
        return self.scan(self.source.replace("</body>", snippet + "</body>"))

    def test_import_syntax(self):
        self.assertEqual(self.insert("<script>const action = 'import', help = 'import a file';</script>"), "")
        for attempt in ("import('remote.js')", "import './a.js'", "import { a } from './a.js'"):
            self.assertIn("network dependency", self.insert(f'<script type="module">{attempt}</script>'))

    def test_original(self):
        self.assertEqual(self.scan(self.source), "")

    def test_unlabeled_input(self):
        self.assertIn("needs an ARIA label", self.insert("<input>"))

    def test_unresolved_label(self):
        self.assertIn("missing ID", self.insert('<textarea aria-labelledby="missing"></textarea>'))

    def test_metadata(self):
        self.assertIn("duplicate metadata", self.insert('<meta property="og:title" content="Extra">'))
        doc = suite.Document(suite.ROOT / "index.html")
        doc.meta.pop("og:image:alt", None)
        doc.meta["og:url"] = suite.SITE + "wrong"
        doc.inspect(published=True)
        self.assertIn("missing og:image:alt", "\n".join(doc.problems))
        self.assertIn("wrong public URL", "\n".join(doc.problems))

    def test_duplicate_element(self):
        self.assertIn("duplicate ID", self.insert('<div id="main"></div>'))

    def test_missing_landmark(self):
        self.assertIn("missing <nav>", self.scan(self.source.replace("<nav ", "<div ")))

    def test_external_script(self):
        self.assertIn("depends on src", self.insert('<script src="https://example.invalid/fixture.js"></script>'))

    def test_stylesheet(self):
        self.assertIn("must not depend", self.insert('<link rel="stylesheet" href="//example.invalid/a.css">'))

    def test_remote_style_or_request(self):
        self.assertIn("CSS", self.insert("<style>@import 'https://example.invalid/test.css';</style>"))
        self.assertIn("network dependency", self.insert("<script>fetch('/unexpected')</script>"))

    def test_studio_routes(self):
        library = suite.ROOT / "edtech" / "Learn.html"
        studio = suite.STUDIO_PAGE
        doc, lesson = suite.Document(library), suite.Document(studio)
        pages = {library: doc, studio: lesson}
        paths = ["learn/studio/Home-learning.html#" + key for key in suite.STUDIO_ROUTES]
        doc.links = paths
        doc.check_links(pages, False)
        self.assertEqual(doc.problems, [])
        doc.links = ["learn/studio/Home-learning.html#made-up"]
        doc.check_links(pages, False)
        self.assertIn("unresolved fragment", "\n".join(doc.problems))
        doc.problems.clear()
        lesson.scripts.clear()
        doc.links = paths
        doc.check_links(pages, False)
        self.assertEqual(len(doc.problems), len(paths))

    def test_studio_download(self):
        kits = suite.lesson_kits()
        self.assertIn(suite.STUDIO_FILE, kits)
        library = suite.ROOT / "edtech" / "Learn.html"
        doc = suite.Document(library)
        url = suite.kit_url(suite.STUDIO_FILE)
        self.assertIn(url, doc.links)
        doc.links = [url, url.replace("studio-", "different-")]
        doc.check_links({library: doc}, False)
        self.assertEqual(len(doc.problems), 1)
        self.assertIn("unexpected external navigation", doc.problems[0])

    def test_quick_kit(self):
        import hashlib
        import tempfile
        from pathlib import Path
        from zipfile import ZipFile
        self.assertEqual(suite.quick_problems(), [])
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / suite.QUICK_KIT.name
            checksum = path.with_suffix(".sha256")
            checksum.write_text("bad")
            with ZipFile(suite.QUICK_KIT) as src, ZipFile(path, "w") as dest:
                for name in src.namelist():
                    data = src.read(name)
                    if name == "Explore.html":
                        data += b"broken"
                    dest.writestr(name, data)
            self.assertIn("quick kit checksum differs", suite.quick_problems(path, checksum))
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            checksum.write_text(digest + "  " + path.name + "\n")
            self.assertEqual(suite.quick_problems(path, checksum), ["quick kit differs from Explore.html"])
            with ZipFile(path, "a") as dest:
                dest.writestr("student-records.txt", b"sample")
            self.assertIn("unexpected, missing or duplicate quick kit files", suite.quick_problems(path, checksum))

    def test_learning_desk(self):
        import hashlib
        from zipfile import ZipFile, ZIP_DEFLATED
        self.assertEqual(suite.desk_problems(), [])
        with TemporaryDirectory() as directory:
            dest = Path(directory) / suite.DESK_ZIP.name
            sha = dest.with_suffix(".sha256")
            def refresh():
                sha.write_text(hashlib.sha256(dest.read_bytes()).hexdigest() + "  " + dest.name + "\n",
                               encoding="utf-8")
            with ZipFile(suite.DESK_ZIP) as src, ZipFile(dest, "w", compression=ZIP_DEFLATED) as test:
                for key in src.namelist():
                    modified = key in ("studio/Home-learning.html", "particles/Particulas.pdf", "word-lab/Word-lab.html")
                    test.writestr(key, src.read(key) + (b"!" if modified else b""))
            sha.write_text("0", encoding="utf-8")
            self.assertIn("incorrect learning desk hash", suite.desk_problems(dest, sha))
            refresh()
            self.assertCountEqual(suite.desk_problems(dest, sha), [
                "learning desk differs from " + f for f in
                ("studio/Home-learning.html", "particles/Particulas.pdf", "word-lab/Word-lab.html")])
            with ZipFile(dest, "a") as test:
                test.writestr("../profile.json", b"{}")
            refresh()
            self.assertEqual(suite.desk_problems(dest, sha), ["unexpected learning desk files"])

    def test_lab_kits(self):
        import hashlib
        from zipfile import ZipFile
        for subdir, stem, papers in suite.LAB_KITS:
            self.assertEqual(suite.lab_problems(subdir, stem, papers), [])
            with TemporaryDirectory() as directory:
                path = Path(directory) / (stem + ".zip")
                checksum = path.with_suffix(".sha256")
                with ZipFile(suite.LEARN / subdir / path.name) as src, ZipFile(path, "w") as dest:
                    for name in src.namelist():
                        raw = src.read(name)
                        dest.writestr(name, raw + b"!" if name == stem + ".html" else raw)
                def issues():
                    return suite.lab_problems(subdir, stem, papers, path, checksum)
                def refresh():
                    checksum.write_text(hashlib.sha256(path.read_bytes()).hexdigest()
                                        + "  " + path.name + "\n", encoding="utf-8")
                checksum.write_text("bad checksum", encoding="utf-8")
                self.assertIn("wrong lab kit hash", issues())
                refresh()
                self.assertEqual(issues(), ["lab kit differs from " + stem + ".html"])
                with ZipFile(path, "a") as altered:
                    altered.writestr("../progress.json", b"{}")
                refresh()
                self.assertEqual(issues(), ["unexpected lab kit contents"])
    def test_javascript(self):
        self.assertIn("syntax error", self.insert("<script>const bad = ;</script>"))

    def test_link_and_anchor(self):
        with TemporaryDirectory() as directory:
            path = Path(directory, "test.html")
            path.write_text('<a href="#absent">broken</a><a href="missing.html">broken</a>', encoding="utf-8")
            doc = suite.Document(path)
            doc.check_links({path: doc}, False)
            self.assertIn("unresolved fragment", "\n".join(doc.problems))
            self.assertIn("broken link", "\n".join(doc.problems))


if __name__ == "__main__":
    unittest.main()
