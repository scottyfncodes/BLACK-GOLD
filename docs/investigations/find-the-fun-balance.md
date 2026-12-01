# Find the fun: early-game economic balance (analysis only; nothing changed)

**Question (product owner):** within three years only 2.5% of blind and 14.2% of informed campaigns have a producing well (17.1% disciplined, 47.5% omniscient). Why, and what small, historically defensible adjustments would give informed, responsible play a reasonable path without raising geological success?

**Labels:** [M] measured here; [CODE] read in the source; [D] documented history (`docs/research/`); [J] judgement; [G] gameplay choice.

## 1. Summary
- **The opening is a one-hole game [M].** Of the 34 informed campaigns that produce, 33 struck on their first hole; of 41 disciplined, 39. Producing ≈ P(first hole on oil ground) × P(that hole is completed): informed 30.8% × 44.6% = 13.7% (measured 14.2%).
- **After the first hole the company cannot make a second real attempt [M].** The first hole costs about $1,065 (median). The second is spudded with a median $223 cash and $300 of credit. In the base run, 364 of 426 later informed holes were spudded with less than $700. Two reached 400 ft and none struck. These token holes cost informed companies $794 each on average.
- **The recovery path never leads to oil [M][CODE].** Contract work is offered only while cash is below a 15-day attempt ($350 derrick + 15 × $12 = $530; `recovery.ts` `MIN_ATTEMPT_DAYS`). So a company climbs back to about $530, raises a derrick it cannot drill, and is broke again.
  - 79% of informed companies took contract work, and 98% of those spudded again.
  - **Not one campaign in any profile struck oil after contract work** (0 of 604).
  - A careful company is not allowed to save: contract work is refused above $530. A prudent saving policy alone therefore changes nothing (informed 14.2 → 14.2).
- **Evidence works, but only for the first site [M].**
  - Leasable ground with oil within 2,500 ft is 3.4% of the land, and 9.7% within 0.5 km of the printed hill.
  - First holes on oil ground: blind 9.6%, informed 30.8%, disciplined 29.2%, omniscient 76.3%. Reading the ground triples the odds over the obvious guess.
  - The informed reading's 2nd, 3rd and 4th+ holes are on oil ground only 13.5%, 7.1% and 4.1% of the time.
- **Cost levers do nothing for informed or disciplined play [M].** Crew $9 → $7, casing −50%, bank credit ×2, standing orders (judgement, $600 a month) and contract pay $400 → $630 each moved informed and disciplined by 0.0 points. Only the omniscient bound moved (+0.4 to +2.1).
- **Best lever:** let contract work run until the company has a real attempt's money (offered below $1,200–1,500 instead of $530), with a prudent player saving before the next hole.
  - Producing: informed 14.2 → 19.6 / 21.7, disciplined 17.1 → 21.7 / 23.3. Every changed world gains and none loses (+13/−0 and +18/−0 informed worlds, p < 0.001).
  - Careless blind play is unchanged at 2.5%. Prudent blind play reaches 7.5% at the $1,200 threshold.
- **Targets:**
  - **Informed ≥ 25–30% and disciplined ≥ 30–35% look unreachable by economics alone.** The best measured combination gives 21.7 / 23.3.
  - The ceiling is set by evidence beyond the first site (about 42% of informed campaigns ever drill oil ground) and by lost holes on oil ground (about 50% of first holes there). It is not set by money.
  - Reaching the targets needs second-site evidence (learning from one's own holes) or the sticking decision (D-5.2-3). Neither one raises geological success.
  - The disciplined-over-informed step is already weak: +2.9 points in the base run (p = 0.12), and +1.7 to +2.5 in every variant.

## 2. Method
- **Build:** the current build (`1f520c2`).
- **Harness:** `tools/analysis/balance.harness.ts`, a scratch copy of `m7.harness.ts`, not merged. With no switch set it reproduces m7 exactly: base 2.5 / 14.2 / 17.1 / 47.5, the same as `step5.2-validation.md` §12.
- **Runs:** each is 240 matched worlds × 4 profiles × 36 months, in 4 shards, about 8 minutes a run.
- **Lever overrides:** env-guarded `vi.mock`s in the harness only, never in `src`:
  - `CREW_DAY`: crew day rate, through `dayRateCents`.
  - `CASING_SCALE`: the `PIPE` prices.
  - `RIG_ADVANCE` and `USED_RIG`: through `creditLimitCents`.
  - `CONTRACT_PAY`.
  - `CONTRACT_UNTIL`: contract work also offered while cash is below this sum; the `contractOffered`/`recoveryPaths` wrapper.
  - `LEASE_SCALE`: through `askingTerms`.
  - `ORDERS`: standing orders.
- **Added scripted behaviours:**
  - `RESERVE`: before a new hole, a prudent profile takes contract work while it is offered and cash is below the reserve.
  - `PERSIST`: decline the driller's "plug it" over stuck tools until four fishing jobs have been tried.
- **Truth:** read only for measurement. Truth-guided play remains the omniscient profile only.
- **Statistics:** paired sign tests and bootstrap CIs come from `tools/analysis/m7-compare.mjs`. At n = 240 a single rate's standard error is about 2.3–2.6 points, so treat unpaired differences under about 3 points as noise.
- **Failure classes, per non-producing campaign, first match wins:**
  1. struck but not producing;
  2. lost a hole on oil ground (mechanical, running sand, casing sizes exhausted, on a spot with oil within 2,500 ft);
  3. money ran out on oil ground;
  4. other on oil ground;
  5. never drilled oil ground.

## 3. Findings
### 3.1 Why campaigns fail (base, % of all 240 campaigns per profile) [M]
| | Blind | Informed | Disciplined | Omniscient |
|---|---|---|---|---|
| **Producing** | 2.5 | 14.2 | 17.1 | 47.5 |
| Never drilled oil-bearing ground | **88.8** | **60.0** | **60.8** | 23.3 |
| Drilled oil ground, lost the hole (stuck, caving, running sand, pipe sizes exhausted) | 7.9 | **19.2** | **16.3** | **26.3** |
| Drilled oil ground, money ran out short of pay | 0.8 | 5.0 | 4.6 | 0.8 |
| Oil ground, stopped short (other) | – | 1.7 | 1.3 | 0.4 |
| Struck, could not cap or produce | – | – | – | 1.3 |

**Holes and money, failed campaigns:**

| | Blind | Informed | Disciplined | Omniscient |
|---|---|---|---|---|
| Holes per failed campaign (mean) | 3.3 | 3.1 | 2.4 | 3.0 |
| First hole spend, median | $1,099 | $1,065 | $1,122 | $1,165 |
| First hole depth, median | 571 ft | 625 ft | 619 ft | 735 ft |
| Cash at second spud, median (+ credit) | $431 (+300) | $223 (+300) | $206 (+300) | $545 (+300) |
| Later holes, median depth | 112 ft | 125 ft | 165 ft | 139 ft |
| Later holes spudded with < $700 cash + credit: reached 400 ft / struck | 1 / 0 of 407 | 2 / 0 of 364 | 9 / 0 of 224 | 3 / 0 of 178 |
| Bankrupt at stop | 100% | 99.5% | 82.9% (33 withdrew) | 99.2% |
| Day stopped (median); cash, debt at stop | 98; $0, $201 | 278; $0, $250 | 243; $39, $300 | 91; $0, $300 |

**Where the money went** (mean $ per failed campaign, cash out; `spendBy` in the harness):

| | Blind | Informed | Disciplined | Omniscient |
|---|---|---|---|---|
| Lease bonuses | 662 | **1,018** | 936 | 503 |
| Derricks ($350 a hole) | **1,149** | **1,072** | 821 | 1,058 |
| Crew days | 662 | 650 | 642 | 790 |
| Pipe (casing, drive pipe) | 454 | 367 | 402 | 436 |
| Fishing | 129 | 118 | 124 | 170 |
| Fieldwork | 0 | 100 | 100 | 0 |
| Contract wages (out) / pay (in) | 228 / 609 | 392 / 1,047 | 233 / 621 | 169 / 451 |
| Borrowed | 219 | 229 | 275 | 262 |

**Reading:**
- **Fixed costs dominate.** Lease and derrick are about 55% of what a failed informed company spends; crew days are 17%. That is why the crew-day and casing levers do nothing (§3.3).
- **Money almost never stops the first hole on oil ground** [M]. No first hole on oil ground ended "capital exhausted" in any profile.
- **Money stops every later attempt** [M]: holes are spudded with what is left and abandoned within days.
- **History allows this kind of failure.** Lucas's first hole "ran out of money" at 575 ft [D, Handbook of Texas]. Gladys City 1893 was abandoned for quicksand at 300–418 ft [D-s].

### 3.2 Exploration effectiveness [M]
| | Blind | Informed | Disciplined | Omniscient |
|---|---|---|---|---|
| First hole on oil ground (oil ≤ 2,500 ft) | 9.6% | **30.8%** | 29.2% | 76.3% |
| Of those, completed (struck) | 26% | 45% | 56% | 58% |
| Median pay depth / depth reached (first holes on oil ground) | 614 / 475 ft | 971 / 548 ft | 945 / 593 ft | 1,043 / 821 ft |
| Ever drilled oil ground in 3 years | 11.3% | 40.0% | 39.2% | 76.3% |

**Base rates** (truth, 240 worlds):
- **Land:** 3.4% of leasable ground has oil within 2,500 ft (1.2% within 1,200 ft).
- **The obvious guess:** within 0.5 km of the printed hill it is 9.7%, matching blind's 9.6%.
- **Worlds:** 217 of 240 worlds have some. The omniscient bound, restricted to oil within about 1,640 ft, finds it in 76%.

**Oil ground by hole number** (with contract work to fund later holes, `contract1200`):

| Hole | 1st | 2nd | 3rd | 4th+ |
|---|---|---|---|---|
| Informed | 74/240 (31%) | 28/207 (14%) | 14/197 (7%) | 22/531 (4%) |
| Disciplined | 70/240 (29%) | 27/192 (14%) | 11/129 (9%) | 4/103 (4%) |

**Answer to Q2:**
- **The evidence is strong for the first site.** It is 3× the obvious guess and 9× random ground.
- **It is weak after that.** Second-tier sites are barely better than blind.
- **Informed play fails for three reasons:**
  - **Mostly (60%)** because its one well-evidenced site is dry and nothing it can read points to a second;
  - **Next (19%)** because a good site is lost to the ground: 40 of 74 informed first holes on oil ground are lost: 17 mechanical, 16 to running sand, 7 with every pipe size used. The commonest ending is after the driller's second fishing job (17 of 41): `FISH_LIMIT` is 2 for cautious and economical men [CODE].
  - **Only 5%** because it could not afford the hole.
- **Money's real effect is on the second attempt,** which it currently forbids (§3.4).

### 3.3 Sensitivities (producing within 3 years, %, same 240 worlds) [M]
| Variant (switch) | All | Blind | Informed | Disciplined | Omniscient | Steps B→I→D→O | Solvent at 3 y (I / D) |
|---|---|---|---|---|---|---|---|
| **Base** (purse $2,500) | 20.3 | 2.5 | 14.2 | 17.1 | 47.5 | +11.7 / +2.9 / +30.4 | 14.6 / 25.8 |
| Purse $3,500 (`START_CASH=3500`) | 24.1 | 5.0 | 17.5 | 19.2 | 54.6 | +12.5 / **+1.7** / +35.4 | 17.5 / 30.4 |
| Crew $9 → $7 a day (`CREW_DAY=7`) | 20.7 | 2.5 | 14.2 | 17.1 | 49.2 | +11.7 / +2.9 / +32.1 | 14.6 / 25.4 |
| Casing −50% (`CASING_SCALE=0.5`) | 20.7 | 2.5 | 14.2 | 17.1 | 49.2 | +11.7 / +2.9 / +32.1 | 14.2 / 25.4 |
| Orders: judgement, $600 a month (`ORDERS=judgement:60000`) | 20.4 | 2.5 | 14.2 | 17.1 | 47.9 | +11.7 / +2.9 / +30.8 | 14.6 / 25.4 |
| Bank credit 20% → 40% of rig ($600) (`RIG_ADVANCE=0.4`) | 20.8 | 2.5 | 14.2 | 17.1 | 49.6 | +11.7 / +2.9 / +32.5 | 14.6 / 25.0 |
| Lease bonuses −50% (`LEASE_SCALE=0.5`) | 21.5 | 2.9 | 15.8 | 17.5 | 49.6 | +12.9 / **+1.7** / +32.1 | 15.8 / 28.3 |
| Contract pay $400 → $630 (`CONTRACT_PAY=630`) | 20.3 | 2.5 | 14.2 | 17.1 | 47.5 | +11.7 / +2.9 / +30.4 | 14.6 / 26.3 |
| Prudent saving, game unchanged (`RESERVE=1200`, I/D) | 20.4 | 2.5 | 14.2 | 17.5 | 47.5 | +11.7 / +3.3 / +30.0 | 14.6 / 28.8 |
| **Contract work below $1,200, prudent I/D** (`CONTRACT_UNTIL=1200 RESERVE=1200`) | 22.8 | 2.5 | **19.6** | **21.7** | 47.5 | +17.1 / +2.1 / +25.8 | 71.7 / 57.9 |
| … the same, blind and omniscient also prudent (`prudentBO`) | – | 7.5 | (19.6) | (21.7) | 59.2 | +12.1 / +2.1 / +37.5 | – |
| Contract below $1,200 + purse $3,000, prudent I/D/O | 25.7 | 3.8 | 19.2 | 20.8 | 59.2 | +15.4 / +1.7 / +38.3 | 71.3 / 55.0 |
| **Contract work below $1,500, prudent I/D/O** (`CONTRACT_UNTIL=1500 RESERVE=1500`) | 27.5 | 2.5 | **21.7** | **23.3** | 62.5 | +19.2 / +1.7 / +39.2 | 88.8 / 74.2 |
| Persistence: fish up to 4 times (`PERSIST=4`, I/D/O) | – | (2.5) | 16.3 | 18.8 | 52.1 | +13.8 / +2.5 / +33.3 | 16.7 / 25.8 |
| Persistence + contract below $1,200 (I/D/O prudent) | – | (2.5) | 20.8 | 22.9 | 60.0 | +18.3 / +2.1 / +37.1 | 64.2 / 52.1 |

**Paired, against base** (`m7-compare.mjs`):

| Variant | Blind | Informed | Disciplined | Omniscient |
|---|---|---|---|---|
| Purse $3,500 | +6 / −0 worlds | +8 / −0 (+3.3 pts, CI 1.3–6.3) | +5 / −0 | +17 / −0 |
| Contract below $1,200 | – | +13 / −0 (+5.4, CI 2.1–8.3, p < 0.001) | +11 / −0 (+4.6, p = 0.001) | – |
| Contract below $1,500 | – | +18 / −0 (+7.5, CI 4.2–10.8) | +15 / −0 (+6.3) | +36 / −0 |
| Lease −50% | – | +4 / −0 (n.s., p = 0.125) | – | – |

The disciplined-minus-informed step is not significant in the base run (+11/−4 worlds, p = 0.12), nor in any variant.

**Why the cost and credit levers are null for informed and disciplined play** [M]:
- The first hole is drilled the same way whatever it costs.
- The savings ($55 a first hole from cheaper crews, about $150 from cheaper pipe) are spent on a token hole, not saved toward a real one. No scripted profile can save, because the game refuses contract work above $530.
- Standing orders change nothing because the scripted players already accept every spending recommendation. They matter for a human who leaves advice unanswered: lapsed advice is taken as "no pipe, drill on" [CODE].

### 3.4 Contract availability as a recovery path [M]
**Base:**
- **Offered:** when a company first could not simply spud, contract work was among its paths in 99.5% of informed cases (205/206), 99.6% of blind and 92% of disciplined.
- **Taken:** informed 79%, blind 84%, disciplined 52%.
- **What followed:** 98% spudded again after it, with the second hole at a median 123 ft. **Producers via that route: 0 of 190 informed, 0 of 202 blind, 0 of 125 disciplined.**

**With contract work offered below $1,200 and a prudent player:**
- 86% of informed companies took it, for a mean 21 months of the 36.
- 205 of 207 made a real (≥ 400 ft) later attempt.
- 14 produced from a later hole, 7 to 33 months in.

**Terms:**
- The fixed contract nets $250 a month ($400 paid, $150 wages; `recovery.ts`).
- That is consistent with the period's contractor gross of about $450–600 per 1,000 ft over 30–60 days [D/estimate, economics §8].
- Raising the pay changes nothing (above). Availability, not price, is what binds.

### 3.5 Recovery levers [M]
- **Used-rig price:** not run. The rig was lost in 0–3 campaigns per profile, so the lever has almost nothing to act on.
- **Bank credit ×2:** null for informed and disciplined (§3.3).
- **Persistence at the stuck tools** (a player's choice, no game change): +2.1 informed and +1.7 disciplined, at about $110 more per first hole. Skill pays here, modestly.

## 4. Recommendations (ranked)
| # | Change | Justification | Measured effect | Risk |
|---|---|---|---|---|
| 1 | **Calibrate "lean times" to a real attempt.** Offer contract work while cash is below what a hole to the company's evidence costs, not 15 days: about $1,200 (median first hole $1,065, p75 $1,376). Either a flat figure, or `MIN_ATTEMPT_DAYS` raised to about 60 (the latter also changes the "drill" path and the end-of-campaign test; only the contract offer was measured here). | [G] recalibration of an existing threshold to the measured pace, as the purse was in P0. [D] drillers of the period did take other people's work between ventures: Sharp, a Dallas water-well contractor, drilled the 1893 Spindletop hole; Corsicana hired a well company for city water wells in 1894. The pay is already period-consistent. | Informed 14.2 → 19.6, disciplined 17.1 → 21.7; careless blind 2.5 unchanged (prudent blind 7.5); omniscient 47.5 → 59.2 if prudent. +13/−0 and +11/−0 worlds. | **Failure changes kind:** informed solvency at 3 y goes from 15% to 72%, and many failures become "a contractor still looking" with about $450 in hand. Grind: about 21 of 36 months on contract. It conflicts with DESIGN's "a way back, not a way to get rich" only at the margin ($250 a month). The contract-market reform should give this a finite, market-driven supply (water wells) rather than an endless lifeline. |
| 2 | **Warn before a hopeless spud.** Before the derrick goes up, the reckoning says when the money will not reach the target (or about 400 ft), and offers contract work instead. | [G] presentation of figures the game already has (P1 reckoning). | Not measured directly. Token holes cost informed companies $794 on average (21% of their spend), and 0 of 364 struck. Recommendation 1 works only because the prudent player stops making them. | Low. It must advise, not forbid: a desperate spud is a legitimate gamble. |
| 3 | **Keep the purse at $2,500.** | The $2,500 is already recalibrated (P0). | $3,500 doubles careless blind (2.5 → 5.0), shrinks the disciplined step to +1.7, and adds nothing once #1 exists (19.2 vs 19.6). | — |
| 4 | **Do not cut crew wages, casing or credit for balance.** | Casing is already below the research estimate ($0.50/ft against an estimated $1.00–1.40 for 10-inch) [D-est]. Crew $9 a day is high against Texas common labour ($0.75–1.25) but low-confidence either way. | Zero effect on informed and disciplined. | Leave on historical grounds only. |
| 5 | **Lease bonuses: research, don't tune.** | `lease.perAcre` is "calibrated M2" with no period source. Leases are the largest single item for failed informed companies ($1,018, a new survey per attempt). | −50%: +1.6 informed (n.s.), and the disciplined step shrinks to +1.7. | A cut without a source would be arbitrary. |
| 6 | **Make the fishing trade visible, and decide D-5.2-3.** | Lost holes on oil ground are 16–26% of all campaigns. Quicksand losses are authentic [D-s]. | Player persistence: +2.1 / +1.7 / +4.6. Changing the sticking hazard was not measured here. | Changing the hazard touches drilling physics, not economics. Needs its own study. |

## 5. Can the targets be met?
| Target | Best measured (contract below $1,500, prudent) | Verdict |
|---|---|---|
| Blind (careless) ≤ ~8% | 2.5% (prudent blind 7.5% at $1,200) | Met |
| Informed ≥ ~25–30% | 21.7% | **Not reachable by economics alone** |
| Disciplined ≥ ~30–35% | 23.3% | **Not reachable by economics alone** |
| Omniscient clearly above | 62.5% | Met |
| Steps ≥ 2 points | B→I +19.2, I→D **+1.7**, D→O +39.2 | Middle step fails (already marginal in base: +2.9, p = 0.12) |
| Failure common for careless play | Blind 97.5% fail, 100% bankrupt | Met |

**Why the ceiling:**
- Informed campaigns drill oil ground at all in about 42% of worlds, even with unlimited prudent attempts, and complete about half of those holes.
- 25%+ needs one of:
  - **better second-site reading:** learning from one's own holes, beyond the M7 disciplined step-outs, which mostly withdraw: 101–111 disciplined companies stopped drilling;
  - **fewer lost holes on oil ground:** D-5.2-3, or casing and fishing play that pays.
- Neither raises geological success, but both lie outside the economic levers asked about.
- The disciplined profile's weak lead over informed is a harness/evidence question (it withdraws rather than uses its extra attempts), not a money one.

## 6. Risks and caveats
- **These are scripted profiles.** The prudent `RESERVE` policy is a new behaviour, not one the game teaches. Whether players find it is a playtest question.
- **Solvency changes meaning.** With recommendation 1, prudent failure is mostly survival without oil. If ruin should stay common for informed play, contract supply must be finite.
- **"Oil ground" is truth within 2,500 ft.** The m7 "within reach" yardstick still assumes 40 ft a day (`step5.2-validation.md` §5 note).
- **The lever implementation is analysis-only.** `CONTRACT_UNTIL` adds the contract path above the attempt cost and leaves the rest of `recoveryPaths` unchanged. The production change may differ.

## 7. Not measured
- Human play.
- Origins and the Syndicate.
- The sticking-hazard variants (D-5.2-3).
- The used-rig price: the rig was almost never lost.
- `MIN_ATTEMPT_DAYS` as implemented in `src`, with its effect on the "drill" path and bankruptcy.
- Contract supply limited by a market.
- Effects beyond 36 months.

## 8. Reproduce
```
npm ci
# one run = 4 shards in parallel; NAME and switches vary (see §3.3)
for k in 0 1 2 3; do OUT=runs/NAME.$k.jsonl WORLDS=240 SHARD=$k SHARDS=4 [switches] \
  npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/balance.harness.ts -t campaigns & done; wait
cat runs/NAME.?.jsonl > runs/NAME.jsonl
# switches used: (none) | START_CASH=3500 | CREW_DAY=7 | CASING_SCALE=0.5 | ORDERS=judgement:60000 | RIG_ADVANCE=0.4
#   | LEASE_SCALE=0.5 | CONTRACT_PAY=630 | RESERVE=1200 | CONTRACT_UNTIL=1200 RESERVE=1200
#   | PROFILES=blind,omniscient RESERVE_PROFILES=blind,omniscient CONTRACT_UNTIL=1200 RESERVE=1200
#   | CONTRACT_UNTIL=1200 RESERVE=1200 START_CASH=3000 RESERVE_PROFILES=informed,disciplined,omniscient
#   | CONTRACT_UNTIL=1500 RESERVE=1500 RESERVE_PROFILES=informed,disciplined,omniscient
#   | PROFILES=informed,disciplined,omniscient PERSIST=4 [+ CONTRACT_UNTIL=1200 RESERVE=1200 RESERVE_PROFILES=informed,disciplined,omniscient]
BASERATE=1 OUT=runs/baserate.jsonl WORLDS=240 npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/balance.harness.ts -t baserate
node tools/analysis/balance-report.mjs ladder runs/base.jsonl runs/NAME.jsonl   # table rows
node tools/analysis/balance-report.mjs detail runs/NAME.jsonl                   # failure classes, money, contracts
node tools/analysis/balance-holes.cjs runs/NAME.jsonl                           # per-hole view
node tools/analysis/m7-compare.mjs runs/base.jsonl runs/NAME.jsonl             # paired tests
```

## 10. Verification after the approved change (1 Dec 2026)
**Change:** contract work is offered until the company holds a real attempt, a derrick and 70 days of rig time ($1,190 at $12 a day; `REAL_ATTEMPT_DAYS` in `recovery.ts`). Before, the line was the fifteen-day minimum, $530. Contract pay, contract length and the fifteen-day minimum to drill are unchanged.

**Runs:** `balance.harness.ts` on the changed build, against the base run above. Same 240 worlds; the sim's own threshold is used, with no `CONTRACT_UNTIL` switch.

| Run | Profile | Producing in 3 y | Worlds +/− vs base | Contract months (mean) | Holes a campaign |
|---|---|---|---|---|---|
| Default play | blind | 2.5% | +0 / −0 | 1.5 | 3.2 |
| | informed | 14.6% | +1 / −0 | 2.3 | 2.8 |
| | disciplined | 17.1% | +0 / −0 | 1.3 | 2.1 |
| | omniscient | 47.9% | +1 / −0 | 0.6 | 2.1 |
| Prudent informed/disciplined (`RESERVE=1200`) | informed | **18.8%** | **+11 / −0** | 18.0 | 4.9 |
| | disciplined | **21.7%** | **+11 / −0** | 8.0 | 2.8 |
| Prudent blind/omniscient | blind | 7.5% | +12 / −0 | 22.6 | 6.7 |
| | omniscient | 59.2% | +28 / −0 | 7.5 | 3.0 |

**Reading:**
- **It matches the simulated lever.** The $1,200 lever (§5) predicted 19.6 / 21.7; the build gives 18.8 / 21.7, since its threshold is $1,190 rather than $1,200.
- **No world loses.** In every run the changed build loses no producing world against the base.
- **Careless play is not rescued.** Default blind play stays at 2.5%. The change helps only a company that chooses to build up money before drilling again.
- **Contract work funds drilling rather than replacing it.**
  - Prudent informed companies drill 4.9 holes against 2.8.
  - A contract month nets $250 ($400 pay less $150 wages), against hundreds of dollars a month from a producing well.
  - The cost is time: a careful company that keeps failing spends many months on contract work (18.0 on average for informed play) and ends solvent without oil. That is a different failure, not success.
- **Open (not changed):** finite contract supply, which §6 recommends if contract work comes to dominate in human play. The human playtest should watch for it.
