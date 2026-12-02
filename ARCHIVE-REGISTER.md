# IV Calculator – Archive register (E12–E14)

Established 2 December 2026 during N16. The user approved E14 and this register; the operational archiving method was subsequently approved on 2 December 2026: deliver the verified E13-named ZIP directly in the conversation; the user keeps the file locally. No archive branch, additional Actions workflow or GitHub Releases for archiving. No claim of separate named storage or delivery without evidence.

## Evidence levels
1. Commit-bound source link recorded (not a binary download test).
2. ZIP bytes actually retrieved and verified: CRC/integrity and file structure/content against the exact Git tree; record scope and date.
3. Verified ZIP stored under exact E13 filename; record storage location and SHA-256.
4. Named file delivered to user; record delivery evidence, distinguish delivery from user confirmation of durable local storage.

All rows without recorded SHA-256/location/delivery evidence remain open. A GitHub-generated ZIP URL or preserved commit is not a separately saved backup.

## v1.9.0 test builds

| Build | Exact app-code commit | Intended E13 filename | Evidence / status |
|---|---|---|---|
| 1 | [e58337434220c653673d479d964a5dbab7ddda9a](https://github.com/StefVB92/iv-calculator/archive/e58337434220c653673d479d964a5dbab7ddda9a.zip) | IV-Calculator-v1.9.0-Build-1-Test.zip | Desktop acceptance; named ZIP unconfirmed |
| 2 | [d48ae4e3ba66e5484c73614c868736923a69c220](https://github.com/StefVB92/iv-calculator/archive/d48ae4e3ba66e5484c73614c868736923a69c220.zip) | IV-Calculator-v1.9.0-Build-2-Test.zip | Provisional user feedback; named ZIP unconfirmed |
| 3 | [de1c60dd228c591031231c0b6b422168f6524a2a](https://github.com/StefVB92/iv-calculator/archive/de1c60dd228c591031231c0b6b422168f6524a2a.zip) | IV-Calculator-v1.9.0-Build-3-Test.zip | Superseded by Build 4; immutable commit recorded only |
| 4 | [b8e64b7313c3b5ffa6a9159041d92f66c4f2c62c](https://github.com/StefVB92/iv-calculator/archive/b8e64b7313c3b5ffa6a9159041d92f66c4f2c62c.zip) | IV-Calculator-v1.9.0-Build-4-Test.zip | Provisional acceptance; named ZIP unconfirmed |
| 5 | [5e3a2c33a55b6c4cc37f9e16ab0e076d3f597082](https://github.com/StefVB92/iv-calculator/archive/5e3a2c33a55b6c4cc37f9e16ab0e076d3f597082.zip) | IV-Calculator-v1.9.0-Build-5-Test.zip | Superseded by Build 6; immutable commit recorded only |
| 6 | [57186350431ab329d251cce8528221e319e45a35](https://github.com/StefVB92/iv-calculator/archive/57186350431ab329d251cce8528221e319e45a35.zip) | IV-Calculator-v1.9.0-Build-6-Test.zip | Provisional acceptance; named ZIP unconfirmed |
| 7 | [fc5054fbdb7b03bcbc3ffe8e7dae4e46e2eb96c0](https://github.com/StefVB92/iv-calculator/archive/fc5054fbdb7b03bcbc3ffe8e7dae4e46e2eb96c0.zip) | IV-Calculator-v1.9.0-Build-7-Test.zip | Preview tests reported successful; superseded by Build 8 |
| 8 | [cb35f267c493edea9fe64740b38a56df562d497e](https://github.com/StefVB92/iv-calculator/archive/cb35f267c493edea9fe64740b38a56df562d497e.zip) | IV-Calculator-v1.9.0-Build-8-Test.zip | Provisional acceptance; named ZIP unconfirmed |
| 9 | [f16a58cbaccd1030690696bad4e65339a0eeb7d4](https://github.com/StefVB92/iv-calculator/archive/f16a58cbaccd1030690696bad4e65339a0eeb7d4.zip) | IV-Calculator-v1.9.0-Build-9-Test.zip | Delivered test commit; 17/17 practical checks, named ZIP unconfirmed |
| 10 | [8f48ca91a1290c3c0cf5224c9cd62d37a93ed5d6](https://github.com/StefVB92/iv-calculator/archive/8f48ca91a1290c3c0cf5224c9cd62d37a93ed5d6.zip) | IV-Calculator-v1.9.0-Build-10-Test.zip | 15/16 practical checks; refined by Build 11 |
| 11 | [7c1b16ad6dd49b3393942e6a104677f94febe6cb](https://github.com/StefVB92/iv-calculator/archive/7c1b16ad6dd49b3393942e6a104677f94febe6cb.zip) | IV-Calculator-v1.9.0-Build-11-Test.zip | 8/8 practical checks; named ZIP unconfirmed |
| 12 | [5e860e8445462c0c47c2e93344ef356b365b2b42](https://github.com/StefVB92/iv-calculator/archive/5e860e8445462c0c47c2e93344ef356b365b2b42.zip) | IV-Calculator-v1.9.0-Build-12-Test.zip | 7/7 practical checks; named ZIP unconfirmed |
| 13 | [4888c0071f2a2edcb549bf0a4d65c215668bac75](https://github.com/StefVB92/iv-calculator/archive/4888c0071f2a2edcb549bf0a4d65c215668bac75.zip) | IV-Calculator-v1.9.0-Build-13-Test.zip | 11/11 practical checks; Git tree 21 files inspected; ZIP bytes/integrity, SHA-256, named storage and delivery unconfirmed |

For Build 13: canonical archive link https://github.com/StefVB92/iv-calculator/archive/4888c0071f2a2edcb549bf0a4d65c215668bac75.zip. Git tree: index.html b79c9b660280311346165fa1ae53b3f32ac00814; sw.js 2eef0299203b9a8c1d408036bbfb1c65d02ef936; 21 blobs. GitHub connector rejects binary repository ZIP endpoint. No binary verification in N16 yet. No named archive supplied. Direct local GitHub download attempt on 2 December failed DNS resolution; codeload download was not accessible through the available web/download mechanism. Build 13 remains open for CRC, full-tree content comparison, SHA-256, named storage and delivery. Build 9 internal preliminary commit 3f036e7857570d9b6fa51d4fefbbffbbf8bbf953 was not delivered as the Build 9 test and must not overwrite the intended final Build 9 archive.

## Historical evidence
- Original 1 December 2026 Work baseline reports six ZIP integrity checks and index.html Git-blob comparisons: public v1.8.1, v1.8.4, v1.8.5, v1.8.6 B11, v1.8.7 B5 and its test commit. This is historical partial content verification, not proof of named E13 storage or delivery; do not claim a fresh full-tree verification.
- Historical PROJECT_STATUS.md records earlier v1.7.0/RC1 uploaded ZIP CRC and index.html/sw.js hash tests. CHANGELOG.md records user confirmation of backups saved for v1.8.1; exact E13 names/locations/hashes not demonstrated by that entry.
- Current public release: [85bbde317154e9ef3026281230bdac85a24c0659](https://github.com/StefVB92/iv-calculator/archive/85bbde317154e9ef3026281230bdac85a24c0659.zip), desired IV-Calculator-v1.8.7-Build-5.zip. Historical verification as above, separate named archive unconfirmed. Cleanup head 654e2b7b2c2371fde521578df4445cfca27454bd has identical files; preserve publication identity.

## Repeatable procedure (approved E14)
Identify the exact approved app-code commit; retrieve or generate complete commit-bound ZIP; verify integrity, file structure and content; use E13 name; calculate SHA-256; deliver separately; record actual storage location and delivery status. Leave missing evidence open. Approved operational method: attach the separately verified E13-named ZIP as a downloadable conversation file. User stores it locally; record actual delivery and local storage confirmation separately. No archive branch, additional Actions workflow or GitHub Releases. If byte retrieval or delivery is blocked, report and leave evidence open; the source link alone never closes E14.

## Historical commit deviations (N16)
85 main commits inspected: 42201c5ecb5e2eab70bf9cc41d951ec1a4f2cc45 has a 54-character subject; c38faf7040c6bc836a601a88901f8f64a4be916a has a short subject and a 97-character full message including body. Three lack the leading version (8e527fc2, adc19f1f, de43a271); three contain Release or its hyphenated compound (a75e6608, a53153da, de43a271). Record these without rewriting history or inferring the agreements applied retroactively. All 28 test-branch and 3 project-docs audit commits through 1451d3e/51bace1 checked against E03–E07. Earlier public fictitious announcements are historical deviations; current main feed empty and production cleanup deployment successful. D07 governs future exceptions and cleanup.
