# I21 — Build 15: softer Optimize fallback (27 December 2026 CET)

Owner reported missing fallback in Extra Hard for Zacian (Crowned Sword), Great League, on clean Build 14. Reproduced on the embedded Revision 6 data: Extra Hard no results, Hard one result. Extra Hard now offers Hard when it has results, otherwise Soft if eligible rows exist; Hard offers Soft. No fallback if no valid league results. Both IV Rankings and Check my IVs use this temporary reveal/hide action; saved mode, thresholds, Rank 1 Detection and Top Performers are unaffected. Updated Help and matching engine source/embedded script, normal production candidate endpoints retained. Build 15 and release note build timestamp updated.

Targeted checks: 28/28 actual-data engine assertions; D4 simulated result-view 72/72; HTML and worker scripts compile, embedded/external engine identical. Physical retest pending. Production main and database untouched; no release or new E14 archive until approval. B15 audit counter 7/10.
