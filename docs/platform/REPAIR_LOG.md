# REPAIR_LOG
| # | Change | Issue | Verified by |
|---|---|---|---|
| 1 | Removed duplicate `ansTx` from prototype | A-04 | prototype regression (TEST_REPORT §4) |
| 2 | Removed dead `findDev` | A-05 | same |
| 3 | Added "Export library (JSON)" to prototype library | A-06 | `node --check`; regression (button not click-tested in a dedicated test — see TEST_REPORT) |
| 4 | New Supabase schema 0001 | A-01 | DB tests |
| 5 | Default-deny RLS 0002 | A-03 | DB tests (56 + 34) |
| 6 | Server grading 0003 mirroring TS/prototype | — | differential test |
| 7 | SECURITY DEFINER RPCs with caller checks 0004 | A-03 | DB tests |
| 8 | Rate-limit and lazy close return results instead of raising | A-13 | DB tests |
| 9 | Renamed colliding variable in `board_add_item` | A-14 | DB tests |
| 10 | Pure TS engine ported from prototype | — | 20 unit tests + differential |
| 11 | React/Vite scaffold (teacher quiz authoring+live, learner join+play) | A-01 | offline stub type-check only |
| 12 | Added `package.json` `"type":"commonjs"` in `reference/prototype/` so the old CJS tests run beside the ESM app | test harness | regression run |
Nothing was deleted from the project: originals are preserved in `reference/`.
