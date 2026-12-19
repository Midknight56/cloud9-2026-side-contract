"""Package only declared static assets and a matching official Node.js runtime."""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = json.loads((ROOT / "package.json").read_bytes())["version"]
OUTPUT = DIST / f"side-contract-{VERSION}-portable.zip"
TESTS = ROOT / "test-results" / VERSION
GUIDE = """Side Contract for Windows x64

1. Extract the entire ZIP into a new folder.
2. Run run.cmd and open http://127.0.0.1:4173/ in a current browser.
   To choose a free port, run run.cmd 4300 and use http://127.0.0.1:4300/.
   Keep the same port and browser profile to retain your edits.
3. Start on League. Then open Board and Tracker.
4. The data is real. It is read from dist/league.json inside this folder.
5. No network is needed. Stop the local server with Ctrl+C in the console.

The server binds to loopback. Keep local plans out of the app folder.
See LICENSE, THIRD_PARTY_NOTICES.md, FONT-LICENSE.txt and runtime/LICENSE for distribution terms.
"""
LAUNCHER = r"""@echo off
setlocal
"%~dp0runtime\node.exe" "%~dp0scripts\serve.mjs" %*
exit /b %errorlevel%
"""


def windows(text):
    return text.replace("\n", "\r\n").encode("ascii")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def files():
    runtime = Path(shutil.which("node.exe")).resolve()
    platform = subprocess.check_output(
        [runtime, "-p", "process.platform+' '+process.arch+' '+process.version"], text=True
    ).strip()
    if not platform.startswith("win32 x64 v24."):
        raise SystemExit("Use the installed Windows x64 Node.js 24 distribution.")
    build = json.loads((DIST / "build.json").read_bytes())
    if "league.json" not in build["assets"]:
        raise SystemExit("The League data is missing from the offline asset list.")
    items = {}
    for name in [*build["assets"], "build.json", "sw.js"]:
        path = (DIST / name).resolve()
        if (path.relative_to(DIST).as_posix() != name or path.suffix not in
                {".js", ".json", ".css", ".html", ".svg", ".ico", ".webp", ".woff2"}):
            raise SystemExit("Unexpected build asset")
        items["dist/" + name] = path.read_bytes()
    for name in ("LICENSE", "THIRD_PARTY_NOTICES.md", "FONT-LICENSE.txt", "scripts/serve.mjs"):
        items[name] = (ROOT / name).read_bytes()
    items["runtime/node.exe"] = runtime.read_bytes()
    items["runtime/LICENSE"] = runtime.with_name("LICENSE").read_bytes()
    items["run.cmd"] = windows(LAUNCHER)
    items["README.txt"] = windows(GUIDE)
    items["BUILD.txt"] = windows(
        f"Side Contract {VERSION}\nSite {build['buildId']}\nNode.js {platform}\n"
        f"Runtime SHA-256 {sha(items['runtime/node.exe'])}\n"
    )
    return items


def pack():
    inputs = files()
    with ZipFile(OUTPUT, "w") as archive:
        for name, data in sorted(inputs.items()):
            rec = ZipInfo(name, (2026, 12, 13, 0, 0, 0))
            rec.create_system = 3
            rec.external_attr = (0o100755 if name.endswith((".exe", ".cmd")) else 0o100644) << 16
            archive.writestr(rec, data, compress_type=ZIP_DEFLATED, compresslevel=6)
    print(OUTPUT.name, len(inputs), "files", sha(OUTPUT.read_bytes()))


def check():
    expected = files()
    if "dist/league.json" not in expected:
        raise SystemExit("The portable package must include dist/league.json.")
    TESTS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="portable check ", dir=TESTS) as target:
        folder = Path(target).resolve()
        if folder.parent != TESTS.resolve():
            raise SystemExit("Unexpected extraction path")
        with ZipFile(OUTPUT) as archive:
            if sorted(archive.namelist()) != sorted(expected):
                raise SystemExit("Unexpected release contents")
            for name, data in expected.items():
                if Path(archive.extract(name, folder)).read_bytes() != data:
                    raise SystemExit("Changed release file " + name)
        print("Verified clean extraction", len(expected), "files", sha(OUTPUT.read_bytes()), flush=True)
        environment = os.environ.copy()
        environment["PATH"] = str(folder) + os.pathsep + environment["PATH"]
        subprocess.run(["node", "tests/portable.mjs", str(folder)], cwd=ROOT, env=environment, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    if parser.parse_args().check:
        check()
    else:
        pack()
