# IV Calculator — permanent project context

Updated 2026-12-02 (Europe/Brussels). Start with [Revision 2](IV-Calculator-Projectdocumentatie-Revisie-2.md), [PROJECT_STATUS.md](PROJECT_STATUS.md) and the [current audit register](https://github.com/StefVB92/iv-calculator/blob/test-v1.9.0/AUDIT-PROGRESS-v1.9.0.md). DECISIONS.md, ROADMAP.md and CHANGELOG.md contain historical context; the leading document and verified current state take precedence.

## Product
IV Calculator by StefVB: free, ad-free Pokémon GO web app for fast IV calculation and nickname copying, with PvP, raid and level/XP tools. Preserve existing branding, disclaimer, privacy behavior and English UI. Project discussions are in Dutch.

## Environments
- Repository: https://github.com/StefVB92/iv-calculator
- Public production: https://stefvb92.github.io/iv-calculator/ (main).
- Permanent documentation: https://github.com/StefVB92/iv-calculator/tree/project-docs
- Current test branch: test-v1.9.0; approved app-code basis Build 13, 4888c0071f2a2edcb549bf0a4d65c215668bac75.
- Pokémon data branch: pokemon-data; observed endpoint https://raw.githubusercontent.com/StefVB92/iv-calculator/pokemon-data/pokemon-database-v1.json
- Test URL pattern: https://raw.githack.com/StefVB92/iv-calculator/<commit-sha>/<test-file>. Pin exact commit; new commit means new URL. Do not confuse test links with GitHub Pages.
- HTML/CSS/JavaScript, local storage and offline support. Inspect actual source, update metadata and schemas before editing.

## Workflow (agreed)
1. Read documentation and check actual branch head, version, build and test file. Distinguish proposals, approved requirements, implemented changes and user-tested builds.
2. Keep changes targeted; preserve unrelated UI, calculations, history, settings, backups, compatibility and existing style. Discuss changes first when requested.
3. Isolate test builds from production; increment build number; provide commit-specific Githack link and report checks and limitations. User tests on real device.
4. Keep the current audit register up to date during the audit; update PROJECT_STATUS.md at major checkpoints and release handovers with commit, branch, URL, status and next action. Follow B14–B19 and E12–E14. Historical notes remain historical; do not duplicate or silently supersede leading agreements.
5. Never publish production without explicit user approval. Do not silently force updates or overwrite user data.
6. If context is missing or code conflicts with a documented decision, flag it and ask when consequential. Do not invent historical agreements.
7. No secrets or private information in public repository.

## Resume prompt
Hervat ons IV Calculator-project. Lees de leidende Revisie 2, PROJECT_STATUS.md en het actuele auditvoortgangsdocument. Gebruik de overige projectdocumenten als historische context. Controleer de actuele testbranch en commit en ga verder vanaf de eerstvolgende stap. Wijzig de publieke release niet zonder mijn toestemming.

This documentation is reconstructed from available conversation context and verified code, not a complete transcript. Uncertain history must be confirmed before treating it as an agreement.
