# Third-party notices

The proposed [MIT license](LICENSE) covers original Side Contract source, original documentation and the invented practice fixture. The draft grant excludes third-party packages, their accompanying notices, trademarks, quoted rules, and external assets or restricted records. The static app uses system fonts and includes no third-party package code, portraits or match records.

| Development dependency | Version | Terms and where to read the bundled notices |
| --- | --- | --- |
| TypeScript | 5.9.3 | Apache-2.0. `node_modules/typescript/LICENSE.txt` and `ThirdPartyNoticeText.txt`. |
| Playwright Core | 1.65.2 | Apache-2.0. `node_modules/playwright-core/LICENSE`, `NOTICE` and `ThirdPartyNotices.txt`. |
| axe-core | 4.11.1 | MPL-2.0. `node_modules/axe-core/LICENSE` and `LICENSE-3RD-PARTY.txt`. |
| Pillow (Python, `tools/bundle_icons.py` only) | 12.3.0 | MIT-CMU. Resizes the champion pictures. Not in the release. |

The 0.5.0 look uses two kinds of bundled files. First, the Archivo font (Latin subset, woff2 files in `public/`) under the SIL Open Font License 1.1; the license text is in [FONT-LICENSE.txt](FONT-LICENSE.txt). Second, the League champion pictures: square icons from Riot Games' Data Dragon (version 16.24.1), resized to 72 px and saved as `public/c-<id>.webp` by `tools/bundle_icons.py`, only for the champions that appear in `public-data/league.json`. The pictures stay Riot Games' property and are used here as the organizers allow for this contest. The 0.3.0 hinge artwork was removed in 0.5.0.

The optional Windows portable edition includes Node.js 24 for x64 and the matching distribution license and third-party terms at `runtime/LICENSE`. The version and executable digest are in `BUILD.txt`. Node.js serves the site on loopback. It is separate from the static site's browser code.

The lockfile identifies these packages. Chromium used for local verification and FFmpeg used for the private film are installed tools under their own terms. Neither is bundled in the application. Riot and Cloud9 names identify the event or rules context. The app contains links to the published rules.

This checkout and the proposed licensing files are for local review.
