# I21 F3 — Build 13 (27 December 2026 CET)

Owner approved Build 12 rank watermark design. Two remaining fixes: the selected Pokémon card inside Top Performers detail now invokes the existing full-report action, opening PvP IV Search with the same form/league and selected tab, preserving favorites and existing back-to-list behavior. The existing text link still works. Check my IVs uses the original side-by-side reset layout for a single current-form result. Wider evolutionary reports keep full-width Pokémon cards and align reset beside the last result instead of a separate empty row; no-result messages retain a separate reset button to avoid overlap.

Validation: E2 95/95, E3 485/485, D4 53/53, source consistency 11/11 = 644/644. Simulated DOM and source checks, not physical-device rendering; verify navigation and reset placement on phone. No production/DB publication; B15 remains 7/10.
