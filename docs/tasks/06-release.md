# Task 06: version 0.4.0 release package and evidence pictures

Repo: this one (`side-contract`). Branch: `task/06-release` (the lead creates it from the merged task 05). Python, JavaScript, Markdown. Do not change `src/`, `prepare/` or `public-data/`.

## Goal

A 0.4.0 Windows portable package that opens on the real League facts screen, checked by the existing portable test, plus full page pictures of the main screens.

## What to do

1. **Version.** `0.3.1` to `0.4.0` in `package.json`, `package-lock.json` (root package entry only), the footer in `public/index.html`, and `README.md` where it names the current version or the portable zip name (`side-contract-0.4.0-portable.zip`). Leave links to old evidence folders (`docs/evidence/0.3.1/...`) and the history sections of `docs/STATUS.md` and `docs/VERIFICATION.md` as they are.
2. **Package.** `npm run portable` must build `dist/side-contract-0.4.0-portable.zip` and `npm run test:portable` must verify it. The package must contain `league.json` (task 03 added it to the offline asset list) and the League, Opponent and Tracker views. If the portable check keeps a list of expected files or text, update it for 0.4.0. The guide text in the zip (`GUIDE` in `scripts/portable.py`) must say, in short plain sentences: start on League, then Board and Tracker; the data is real and is read from the file `league.json` inside the folder; no network is needed. Remove any text there that calls the default plan a practice plan.
3. **Evidence pictures.** New `tests/evidence.mjs` and script `"evidence": "npm run build && node tests/evidence.mjs"`. It serves `dist/` with `scripts/serve.mjs` on a free port, opens a fresh browser context (headless, `--mute-audio`, no window) and saves FULL PAGE pictures at 1440 wide into `docs/evidence/0.4.0/`: `01-league.png` (the first screen, League view), `02-opponent.png` (Opponent view with `LYON` chosen), `03-board.png` (Board of the default plan), `04-tracker.png` (Tracker with the first six bans chosen), and `01-league-390.png` (League at 390 wide). Run it and commit the pictures. Read each picture back with your image viewer and say in your answer what each shows.
4. **Records.** Add a `0.4.0` section at the top of `docs/STATUS.md` (what changed: real League facts, opponent panel, tracker, starter plans from data, series loader, real default plan) and of `docs/VERIFICATION.md` (the checks that ran and their results, with the counts of your own runs: node tests, browser assertions, prepare tests, the portable check, the outside check result from `docs/OUTSIDE-CHECK.md`, the package sha256). Plain short sentences, no dashes between words, no claim you did not run.

## Tests

`npm test`, `npm run test:league`, `npm run test:starter`, `npm run test:views`, `npm run test:browser`, `npm run portable`, `npm run test:portable`, `npm run evidence`, and `python -m unittest discover -s prepare/tests -t .` all pass in one go from a clean `dist/` and `test-results/`.

## Done when

- The above pass. Report the zip name, size and sha256, and the five picture paths.
- Only these files change: `package.json`, `package-lock.json`, `public/index.html`, `README.md`, `scripts/portable.py`, `tests/portable.mjs` (only if needed), `tests/evidence.mjs`, `docs/STATUS.md`, `docs/VERIFICATION.md`, `docs/evidence/0.4.0/*.png`, `docs/tasks/`. The zip in `dist/` is not committed.
