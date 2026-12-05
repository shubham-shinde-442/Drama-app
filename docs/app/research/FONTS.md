# Fonts: provenance and licence (2026-12-05)

Owner decisions (locked): Outfit for headings (600/700/800), DM Sans for body (400/500/600/700), SIL OFL 1.1, self-hosted (no Google Fonts requests at runtime), $0. Web: one variable woff2 per family. Native: static TTFs per weight.

## Result
All 13 files that an earlier, interrupted run left in the repo are **byte-identical to official upstream files**. Nothing was replaced. verified: sha256 of each repo file equals the sha256 of the same file downloaded fresh from GitHub at a pinned commit (downloads in `/private/tmp/claude-501/fontsrc/dl/`, not in the repo).

The pinned commits are the same ones Google Fonts ships. verified: `google/fonts` `ofl/outfit/METADATA.pb` and `ofl/dmsans/METADATA.pb` (main, read 2026-12-05) name these commits.
- Outfit: `github.com/Outfitio/Outfit-Fonts` @ `902773808eb372f70fb34e8946dd1ffe604efc79` (2023-03-26, the current HEAD). google/fonts lists the repo as `googlefonts/Outfit-Fonts` with the same commit hash.
- DM Sans: `github.com/googlefonts/dm-fonts` @ `d0520ba03bd780f5dccb3024854463d44f699b78` (2023-06-14, "STAT table updated"). This is **one commit behind** the repo's HEAD `4412393` (2024-07-03, "Tabular update - Fonts exported"), whose files differ (for example, HEAD's DMSans-Regular.ttf is 78,256 bytes). We use what Google Fonts uses.

Raw URL pattern: `https://raw.githubusercontent.com/<repo>/<commit>/<path>` (`[` and `]` encoded as `%5B` `%5D`).

| Repo path | Size (bytes) | sha256 | Official source (repo @ commit : path) | Status |
|---|---|---|---|---|
| app/fonts/Outfit-Variable.woff2 | 45,064 | d7340c446921781adfcf7c8fbffab32867904caa14cf6170533f5a58e2051e1b | Outfitio/Outfit-Fonts @ 9027738 : `fonts/variable/Outfit[wght].woff2` | verified-official |
| app/fonts/DMSans-Variable.woff2 | 88,504 | e80dcae1d6cec824ed44daa671795d742f5c9ad8d50f7774bd0418eb44bfd4e1 | googlefonts/dm-fonts @ d0520ba : `Sans/fonts/webfonts/DMSans[opsz,wght].woff2` | verified-official |
| app/fonts/OFL-Outfit.txt | 4,389 | c676351bf8576b9aba743cd5eaa8c0e7ee0d51f805d720447b4df4ddb6a2e416 | Outfitio/Outfit-Fonts @ 9027738 : `OFL.txt` (also = google/fonts `ofl/outfit/OFL.txt`) | verified-official |
| app/fonts/OFL-DMSans.txt | 4,482 | 9af36190332437f5ecd09974de43c1f7c77a310a996cdd8ceb25628b458840e1 | googlefonts/dm-fonts @ HEAD : `Sans/OFL.txt` (also = google/fonts `ofl/dmsans/OFL.txt`) | verified-official |
| native/assets/fonts/Outfit-SemiBold.ttf | 76,116 | bf2e1d2a6ec2a67952e8b36edd2b2bb9f340c0cdd10b0ad5145b4dbbc1339608 | Outfitio/Outfit-Fonts @ 9027738 : `fonts/ttf/Outfit-SemiBold.ttf` | verified-official |
| native/assets/fonts/Outfit-Bold.ttf | 75,992 | f620b69582e06d7e1b3bbde74ed8c5876eadabb038390780db2a3414a1490197 | same : `fonts/ttf/Outfit-Bold.ttf` | verified-official |
| native/assets/fonts/Outfit-ExtraBold.ttf | 74,048 | 0f028cbdc61a588bc44fef911e8d2bcfc0bc05b241a9b797686024d269d964b6 | same : `fonts/ttf/Outfit-ExtraBold.ttf` | verified-official |
| native/assets/fonts/DMSans-Regular.ttf | 74,376 | ea5c558ae17a64d656ae271c3b16ba1de09a9987fb74630297c8b779d566fd4a | googlefonts/dm-fonts @ d0520ba : `Sans/fonts/ttf/DMSans-Regular.ttf` | verified-official |
| native/assets/fonts/DMSans-Medium.ttf | 74,228 | 7b7bc054b9e596c49faac2a7606e6319678a565c976dcb2a190e04c1b31beaa1 | same : `Sans/fonts/ttf/DMSans-Medium.ttf` | verified-official |
| native/assets/fonts/DMSans-SemiBold.ttf | 74,520 | 15478fb9a6dd2363b3e8a0de40d3132fcf13fbf43d05a15ce28bb405badac2a6 | same : `Sans/fonts/ttf/DMSans-SemiBold.ttf` | verified-official |
| native/assets/fonts/DMSans-Bold.ttf | 74,476 | 6e8da8e9ad85ae169ca3f13b0196fa5e7feae8478d9b0e1854443281ec4bdf08 | same : `Sans/fonts/ttf/DMSans-Bold.ttf` | verified-official |
| native/assets/fonts/OFL-Outfit.txt | 4,389 | c676351b… (same as app copy) | as app/fonts/OFL-Outfit.txt | verified-official |
| native/assets/fonts/OFL-DMSans.txt | 4,482 | 9af36190… (same as app copy) | as app/fonts/OFL-DMSans.txt | verified-official |

## Licence check
- Both families: SIL Open Font License 1.1. verified: the shipped OFL texts are byte-identical to the upstream `OFL.txt` and to `google/fonts` `ofl/<family>/OFL.txt`.
- Copyright lines: "Copyright 2021 The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts)" and "Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts)".
- No Reserved Font Name is declared in either header, so subsetting or converting the files later would not force a rename. verified: header read; "Reserved Font Name" appears only in the standard definitions clause.
- What OFL requires of us: ship the licence text next to the fonts (done, in both folders), do not sell the fonts by themselves, keep the copyright notice. Bundling inside an app is allowed. belief: check (general reading of OFL 1.1, not legal advice).

## Native: expo-font
- `native/package.json`: Expo SDK 58 (`expo ~58.0.25`). `expo-font` is **not** a direct dependency. verified: read package.json.
- It is already in `node_modules` as a dependency of `expo` (`expo-font 58.0.12`, required by expo as `~58.0.12`). verified: `native/node_modules/expo/package.json`. It is MIT. belief: check (licence field not read).
- Install command for the frontend team (not run): `cd native && npx expo install expo-font -- --legacy-peer-deps`. The `--legacy-peer-deps` part is there because an earlier `npx expo install` failed with an npm ERESOLVE peer conflict (see LICENSES.md, "Native UI additions"). Try without it first.
- Static vs variable on Android: no official guidance was looked up in this run, so the owner's choice (static TTFs per weight) stands. belief: check.

## Security gate (`bash scripts/security/run-all.sh`, run 2026-12-05)
**FAILED because of the web fonts.** The gate itself was not changed.
- `scripts/security/check-bundle.mjs:9-10`: `ALLOWED_TOP` and `ALLOWED_DIRS` have no `fonts` entry, so every file under `app/fonts/` is reported as "not in allow-list" (line 39). All 4 files fail: `fonts/DMSans-Variable.woff2`, `fonts/Outfit-Variable.woff2`, `fonts/OFL-DMSans.txt`, `fonts/OFL-Outfit.txt`.
- That also fails the web test `app/tests/security.test.mjs:28` ("bundle: the real app/ passes in dev mode"): 283/284 pass.
- To fix (for the manager or system design, not done here): add something like `fonts: /^(Outfit|DMSans)-Variable\.woff2$|^OFL-(Outfit|DMSans)\.txt$/` to `ALLOWED_DIRS`. The licence files have to stay in the bundle, so the rule must allow them too.
- Other results: scan-secrets 0 findings (woff2/ttf are skipped by extension, `scan-secrets.mjs:27`; the OFL .txt files were scanned); native tsc OK; native jest 425/425; placeholder check only warns (dev mode).
- The native fonts trip nothing: `check-bundle` only scans `app/`.

## Notes
- Skipped or could not run: no official Expo/Android guidance on variable fonts was looked up; the expo-font licence text was not read.
- Deviated from the brief: none. No files replaced.
- Risks: DM Sans is the Google Fonts commit, one commit behind upstream HEAD (2024 "Tabular update"), which is fine. The web gate stays red until `check-bundle.mjs` allows `fonts/`. The woff2 files are full fonts (Outfit 45 KB, DM Sans 88 KB incl. opsz axis); subsetting is optional later.
