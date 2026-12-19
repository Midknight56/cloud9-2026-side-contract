#!/bin/sh
# Rebuild the film. Needs: the package zip in dist/, ffmpeg on PATH, a local voice tool (VOICE_DIR) and Node with Playwright.
# One encode at a time. The output stays outside git, in cloud9-2026-films/side-contract.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${FILM_OUT:-"$HERE/../../../../cloud9-2026-films/side-contract"}
export FILM_OUT="$OUT"
VERSION=$(grep -m1 '"version"' "$HERE/../../package.json" | sed 's/.*: "\(.*\)".*/\1/')
VOICE_DIR=${VOICE_DIR:?set VOICE_DIR to the folder that holds voice.py and voice_check.py}
node "$HERE/film.mjs"
cd "$OUT"
python "$VOICE_DIR/voice.py" take.mp4 take.srt --say "$HERE/say.json" --out take-voice.mp4
python "$VOICE_DIR/voice_check.py" take.mp4 take-voice.mp4 take.srt
LENGTH=$(ffprobe -v error -show_entries format=duration -of csv=p=0 take.mp4)
python "$HERE/music.py" music.wav "$LENGTH"
sh "$HERE/mix.sh" take-voice.mp4 music.wav side-contract-$VERSION.mp4
cp take.srt side-contract-$VERSION.srt
ffmpeg -v error -y -i side-contract-$VERSION.mp4 -vf "fps=1/5,scale=480:-1,tile=6x6:padding=4:color=black" -frames:v 1 contact-final.jpg
