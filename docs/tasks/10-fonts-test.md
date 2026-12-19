# Task 10: a check for the bundled font and champion pictures

## Goal

Side Contract 0.5.0 bundles the Archivo font (SIL Open Font License 1.1) and 156 champion pictures so the screen looks the same on every machine and works offline. Add a Python test that fails when a font file, its `@font-face` rule, a server type rule, the offline asset list or the license goes missing.

## Files

- Create `prepare/tests/test_bundled_look.py` (Python `unittest`, no new dependency). Look at the other files in `prepare/tests/` for how tests are started (`python -m unittest discover -s prepare/tests -t .`).
- Do not change any other file.

## The test to write first (it must fail when you remove a font file or the license line)

1. Every file named in an `@font-face` `src: url(...)` of `public/versus.css` exists in `public/` and starts with the bytes `wOF2`. The set of referenced files equals the set of `public/*.woff2` files.
2. `--display` and `--body` in `public/versus.css` start with a family that has an `@font-face`.
3. `scripts/serve.mjs` has a content type for `.woff2` (`font/woff2`) and for `.webp` (`image/webp`).
4. Every champion `id` in `public-data/league.json` has `public/c-<id>.webp` that starts with the bytes `RIFF` and is under 9000 bytes.
5. `scripts/portable.py` lists `.webp` and `.woff2` among the file suffixes it accepts.
6. `FONT-LICENSE.txt` contains the words "SIL OPEN FONT LICENSE Version 1.1".
7. `public/versus.css` has no `url(` that starts with `http`.

## Done when

`python -m unittest discover -s prepare/tests -t .` passes. Show the failing run: temporarily rename `public/archivo-900.woff2`, run the test, see it fail, rename it back.

## Rules

Do not commit. Use short plain sentences in comments.
