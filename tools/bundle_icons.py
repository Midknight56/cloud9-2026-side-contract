"""Bundle Riot Data Dragon champion square icons so the app works offline.

Reads the champion list from public-data/league.json, takes each champion's square icon from
Data Dragon (one folder of PNG files named by Data Dragon id), resizes it to 72 px and writes
public/c-<id>.webp. Only the champions the app lists are bundled.

  python tools/bundle_icons.py --version 16.24.1            (downloads from Data Dragon)
  python tools/bundle_icons.py --source C:\\folder\\of\\png   (uses a folder you already have)

Riot's champion pictures stay Riot Games' property. See THIRD_PARTY_NOTICES.md.
"""
import argparse
import json
import re
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SIZE = 72
# Names whose Data Dragon id is not the name without punctuation.
SPECIAL = {"wukong": "MonkeyKing", "renataglasc": "Renata", "nunuwillump": "Nunu"}


def squash(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())


def dd_id(name, known):
    key = squash(name)
    if key in SPECIAL:
        return SPECIAL[key]
    for candidate in known:
        if squash(candidate) == key:
            return candidate
    raise SystemExit(f"No Data Dragon icon for {name!r}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", default="16.24.1")
    parser.add_argument("--source", help="folder of Data Dragon champion PNG files named <DataDragonId>.png")
    args = parser.parse_args()

    league = json.loads((ROOT / "public-data" / "league.json").read_text(encoding="utf-8"))
    base = f"https://ddragon.leagueoflegends.com/cdn/{args.version}"
    if args.source:
        known = sorted(path.stem for path in Path(args.source).glob("*.png"))
    else:
        with urllib.request.urlopen(f"{base}/data/en_US/champion.json", timeout=30) as response:
            known = sorted(json.load(response)["data"].keys())
    out = ROOT / "public"
    total = 0
    for champion in league["champions"]:
        source_id = dd_id(champion["name"], known)
        if args.source:
            raw = (Path(args.source) / f"{source_id}.png").read_bytes()
        else:
            with urllib.request.urlopen(f"{base}/img/champion/{source_id}.png", timeout=30) as response:
                raw = response.read()
        image = Image.open(BytesIO(raw)).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
        target = out / f"c-{champion['id']}.webp"
        image.save(target, "WEBP", quality=86, method=6)
        total += target.stat().st_size
    print(f"{len(league['champions'])} icons, {total // 1024} KB, Data Dragon {args.version}")


if __name__ == "__main__":
    main()
