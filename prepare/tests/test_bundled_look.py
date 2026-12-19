import json
import re
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"


class BundledLookTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = (PUBLIC / "versus.css").read_text(encoding="utf-8")

    def test_font_files_match_font_face_references(self):
        faces = re.findall(r"@font-face\s*\{([^}]*)\}", self.css, re.IGNORECASE | re.DOTALL)
        self.assertTrue(faces, "versus.css must define at least one font face")
        references = set()
        families = set()

        for face in faces:
            family = re.search(r"\bfont-family\s*:\s*([^;]+)", face, re.IGNORECASE)
            if family:
                families.add(family.group(1).strip().strip("\"'").casefold())
            source = re.search(r"\bsrc\s*:\s*([^;]+)", face, re.IGNORECASE)
            self.assertIsNotNone(source, "Every font face must have a src")
            if source is None:
                continue
            urls = re.findall(r"url\(\s*(['\"]?)(.*?)\1\s*\)", source.group(1), re.IGNORECASE)
            self.assertTrue(urls, "Every font face src must include a URL")

            for _, url in urls:
                url_path = unquote(urlsplit(url).path).lstrip("/")
                font_path = PUBLIC / url_path
                try:
                    font_path.resolve().relative_to(PUBLIC.resolve())
                except ValueError:
                    self.fail(f"Font file must be inside public/: {font_path}")
                references.add(font_path.resolve())
                self.assertTrue(font_path.is_file(), f"Missing font file: {font_path}")
                if font_path.is_file():
                    self.assertTrue(font_path.read_bytes().startswith(b"wOF2"), f"Invalid WOFF2 file: {font_path}")

        bundled = {path.resolve() for path in PUBLIC.glob("*.woff2")}
        self.assertEqual(references, bundled, "Font face references must match the bundled WOFF2 files")

        for variable in ("--display", "--body"):
            with self.subTest(variable=variable):
                declaration = re.search(rf"{re.escape(variable)}\s*:\s*([^;]+)", self.css)
                self.assertIsNotNone(declaration, f"Missing {variable} font stack")
                if declaration is None:
                    continue
                first_family = declaration.group(1).split(",", 1)[0].strip().strip("\"'").casefold()
                self.assertIn(first_family, families, f"{variable} must start with a bundled font family")

    def test_server_declares_font_and_webp_types(self):
        server = (ROOT / "scripts" / "serve.mjs").read_text(encoding="utf-8")
        self.assertRegex(server, r"['\"]\.woff2['\"]\s*:\s*['\"]font/woff2['\"]")
        self.assertRegex(server, r"['\"]\.webp['\"]\s*:\s*['\"]image/webp['\"]")

    def test_champion_pictures_are_bundled_and_small(self):
        league = json.loads((ROOT / "public-data" / "league.json").read_text(encoding="utf-8"))
        champions = league["champions"]
        self.assertEqual(len(champions), 156, "The bundled look expects 156 champion pictures")

        for champion in champions:
            with self.subTest(champion=champion["id"]):
                image = PUBLIC / f"c-{champion['id']}.webp"
                self.assertTrue(image.is_file(), f"Missing champion picture: {image}")
                if image.is_file():
                    content = image.read_bytes()
                    self.assertTrue(content.startswith(b"RIFF"), f"Invalid WebP file: {image}")
                    self.assertLess(len(content), 9000, f"Champion picture is too large: {image}")

    def test_portable_package_accepts_font_and_champion_images(self):
        portable = (ROOT / "scripts" / "portable.py").read_text(encoding="utf-8")
        suffixes = re.search(r"path\.suffix\s+not\s+in\s*\{([^}]*)\}", portable, re.DOTALL)
        self.assertIsNotNone(suffixes, "Could not find portable asset suffix list")
        accepted = set(re.findall(r"['\"](\.[^'\"]+)['\"]", suffixes.group(1)))
        self.assertIn(".webp", accepted)
        self.assertIn(".woff2", accepted)

    def test_font_license_is_present(self):
        license_text = (ROOT / "FONT-LICENSE.txt").read_text(encoding="utf-8")
        self.assertIn("SIL OPEN FONT LICENSE Version 1.1", license_text)

    def test_stylesheet_has_no_remote_urls(self):
        urls = re.findall(r"url\(\s*(['\"]?)(.*?)\1\s*\)", self.css, re.IGNORECASE | re.DOTALL)
        remote = [url for _, url in urls if url.lstrip().casefold().startswith("http")]
        self.assertEqual(remote, [], "versus.css must not use remote assets")


if __name__ == "__main__":
    unittest.main()