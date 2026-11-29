# Frozen baselines

These are measurements of the game *before* a planned change, kept so that the change can be paired against them later. They are never re-derived after the change, and none of this runs in CI.

## The first hour: before the contract market (frozen 2026-11-29)

| | |
|---|---|
| **Build** | main `1bf9d90` (after PR #27). `src/` and `tests/` are identical to the branch it was run from |
| **Geology version** | 3 |
| **Golden hashes** | ten-year `0ec7ccad790c9c`; field `0735b337e8f2ab` |
| **Harness** | `tools/analysis/m7.harness.ts` (the `firstHour` record): 240 worlds, the $1,500 start, four profiles, three-year campaigns |
| **Run** | `OUT=… WORLDS=240 SHARD=k SHARDS=4 npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m7.harness.ts` for k = 0 to 3, then concatenated |
| **File** | `first-hour-1bf9d90.m7.jsonl.gz`: 960 campaign rows and 4 shard summaries. The uncompressed file's sha256 begins `3b1dc3188caffbd9` |
| **Compare** | `node tools/analysis/m7-compare.mjs <baseline.jsonl> <after.jsonl>`. Decompress the file first |

### Results

| Profile | Producing in 3 years | Solvent at 3 years | Bankrupt before production | Wells (median) | Took contract work | Contracts (median, among takers) | First spud day (median) | End worth (median) |
|---|---|---|---|---|---|---|---|---|
| blind | 2.5% | 2.5% | 97.5% | 3 | 81.7% | 2 | 0 | −$229 |
| informed | 11.7% | 11.7% | 88.3% | 2 | 87.1% | 3 | 149.5 | −$200 |
| disciplined | 17.1% | 21.2% | 78.8% | 2 | 60.4% | 3 | 149.5 | −$210 |
| omniscient (bound) | 50.0% | 50.4% | 49.6% | 1 | 38.8% | 2 | 0 | $3,673 |

**Findings:**
- **M10 did not change the first hour.** These figures equal the Stage 2 measurement (`docs/M10-PLAN.md` §6.5) for the profiles that table reports: disciplined 17.1%, 21.2% and 60%; informed 11.7% and 87%.
- **The contract lifeline carries much of the first hour.** Its fixed contract work (`company/recovery.ts`) is taken by 60–87% of the non-omniscient profiles. It is retained until historically grounded demand before a strike is functional (step 6 of `docs/investigations/contract-market-plan.md`). Every change will be measured against this file.

### Not covered by this baseline
- Feel, waiting, and whether alternatives are visible to a person. Scripted profiles cannot measure these (`docs/M10-PLAN.md` §6.5); the PLAYCRAFT first-hour score of 70 (§7.4) is the qualitative baseline.
- The producing field and the Rush. Their baselines are the M10 harness outputs in `docs/M10-PLAN.md` §8c–§8f.

## Step 3: the contract market with money (frozen 2026-11-29; accepted as complete)
This is the regression and economic comparison baseline for step 4 and later steps. Do not tune toward it or away from it. The balancing concerns it records (contractor churn, repeated rail journeys, the 30-day dispatch equilibrium, contracts by the foot dominating, unverified economic assumptions) are acknowledged and deliberately left as they are (`docs/investigations/step3-plan.md` §6).

| | |
|---|---|
| **Build** | main `27a2052` (PR #31) |
| **Goldens** | ten-year `0ec7ccad790c9c`; field `0586983f20449a` |
| **Rush and contractors** | `step3-rush-27a2052.jsonl.gz`: `tools/analysis/step2.harness.ts` over the 95 strike worlds, five years, passive (`WORLDS=240`). One row per world: rival wells, timing, waits, rigs present, departures, returns, terms, contractors' cash and margins, company worth. The uncompressed file's sha256 begins `12c2b60c997b82e9` |
| **First hour** | `step3-first-hour-27a2052.m7.jsonl.gz`: the m7 harness, 240 worlds × 4 profiles. All 765 campaigns without oil are byte-identical to `first-hour-1bf9d90`. The uncompressed file's sha256 begins `543aa5e3a01e096d` |
