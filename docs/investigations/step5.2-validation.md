# Step 5.2: comparative validation (original against corrected model), for review

> **Status: FOR REVIEW. The branch is not merged or deployed.**
> - **Implementation:** `step5.2-plan.md`.
> - **Controls:** all frozen baselines are kept unchanged.
>   - m7 first hour `step3-first-hour-27a2052`;
>   - the Rush `step3-rush-27a2052`;
>   - the step 4 hiring study;
>   - the step 5 study (`step5-plan.md` §12; its footage profitability already marked invalidated by step 5.1).
> - **Candidate baselines:** listed in §10 for explicit approval. None is frozen.
> - **Economic parameters:** none changed. Every consequence below is **measured, not compensated** (authorization C).

**Method.**
- The old engine is production `e0e7e17` (a worktree at `ac63b18`, identical in behaviour; step 5.1a moved no baseline). The new engine is the branch.
- Both are run on the **same seeds, sites and policies**.
- Where a study starts from the company's own strike, a slower first well changes which worlds strike. Those studies are therefore run on **both** engines with the same analysis-only capital through the strike (`STRIKE_CAPITAL`, withdrawn once capped). They are compared on the worlds where **both** strike. The frozen control is shown beside them.
- Capital is not neutral: with it the old engine strikes in 118 worlds, not 95, and 5 of the 95 control worlds differ. This is why the frozen control alone is not the matched comparison.

## 1. Summary
| Question | Old | New | Reading |
|---|---|---|---|
| Actual drilling pace, the company's holes of 600 ft or more (median, p10–p90) | 86 ft a day (57–99) | **35.7 (28.7–40.5)** | Inside Carll's 25–45 |
| Elapsed pace from spud, including rig-up | 63.5 (47–71) | **26.6 (21.9–28.9)** | Inside Carll's 20–30 |
| Player and NPC holes on the same sites | Inconsistent: engine about 64 ft a day and 48% lost; NPC 35 ft a day by construction and a flat 15% lost | **Equivalent on held-out worlds** for days and loss rate; lost depth and oil rate show small residual differences (§3) | One model |
| First hour: campaigns reaching production (960 matched) | 20.3% | **8.6%** | **Large fall** (§5) |
| First hour: bankrupt before production | 78.5% | **90.6%** | |
| Rush: rival wells / rival oil (81 matched strike worlds, 5 years) | 1,331 / 280 | **1,008 / 176** | Slower and cooler |
| NPC contractors: margin per job; contractors losing money | +$256; 36 of 354 | **−$96; 239 of 324** (62 broke) | **Contracting by the foot at 60¢ fails** at an evidenced pace (§6) |
| The company selling drilling by the foot: median margin per job (64 matched) | +$298 | **−$57** (58% of jobs lose) | §6.3 |
| Simulation cost: five years of the field golden; save size | 249 ms; 15.8 KB | 451 ms; 21.6 KB | About 1.8×; +36% (§8) |

## 2. Pace and where the time goes (the company's holes)
**Data:** the pace probe (`tools/analysis/pace.harness.ts`), matched.
- 668 company holes on the strike worlds' first sites and offsets: the same sites, policy and analysis capital on both engines.
- The driller's judgement is trusted; his counsel to quit is declined.

| | Old | New |
|---|---|---|
| Actual drilling ft a day (bit, bailing, dressing): p10 / p25 / median / p75 / p90 | 57 / 77 / 86 / 93 / 99 | 28.7 / 33.5 / **35.7** / 38.1 / 40.5 |
| Elapsed ft a day including rig-up: p10 / median / p90 | 47.3 / 63.5 / 71.0 | 21.9 / **26.6** / 28.9 |
| Holes of 600 ft or more faster than 45 ft a drilling day | 97% | 3.5% (the exceptional) |
| Days per hole, all: p10 / p25 / median / p75 / p90 | 9 / 11.5 / 14.8 / 18.4 / 23.5 | 10.8 / 17.1 / **26.8** / 39.3 / 51.0 |
| Days per hole of 600 ft or more: p10 / median / p90 | 11.4 / 16.1 / 28.7 | 23.9 / **36.8** / 59.2 |
| Holes that came in (of 668) | 396 | 290 |
| Lost after fishing | 7.3% | 10.6% |

**Time by category** (holes of 600 ft or more):

| | Old | New | Days per hole (new) |
|---|---|---|---|
| Bit on bottom | 61.3% | 49.8% | |
| Bailing | 15.5% | 25.3% | |
| Sunday | — | 13.1% | 5.65 |
| Rig-up | 15.8% | 6.9% | 3 |
| Breakdowns (repair) | — | 1.3% | 0.58 |
| Stuck and fishing | 2.2% | 1.3% | 0.58 (0.41 before) |
| Casing, dressing, driving | 5.2% | 2.2% | |

**Reading.** Most of the slowing is in the work itself: half the rate on bottom, and bailing every few feet. Sunday adds a seventh. Breakdowns are a small, identifiable cost. No category is a penalty without a cause.

**Against the evidence:** Carll's Dennis No. 1 (1877–78) took 1,719 ft in 66 days from the start of drilling, about 26 ft an elapsed day, with 47 drilling days at about 36½ ft. The model's medians are 26.6 and 35.7. This match is a **calibration result, not an independent validation**: the two calibrated figures (`CUTTINGS_PER_FT`, `ROP_SCALE`) were set to land in Carll's range. The breakdown rate and Sunday are not fitted.

## 3. The player and other operators under the same conditions
**The question:** do other operators' holes, resolved by `resolveRival`, behave as the full engine would on the same sites?

**Data:** the equivalence harness (`tools/analysis/equivalence.harness.ts`).
- 595 sites chosen by the Rush's own ventures on the strike worlds.
- Each drilled once by the full engine to 1,800 ft (the middle of ventures' purses), the driller's judgement trusted.
- The abstraction resolves each site 20 times.
- Tables fitted on the even-numbered worlds (310 sites); **validated on the odd-numbered (285 sites, unseen)**.

### 3.1 Before step 5.2 the two did not agree (matched, the old engine on the same 595 sites)
| | Old engine | Old NPC model |
|---|---|---|
| Pace of completed holes | about 59–64 ft a day | 35 by construction |
| Lost or stalled short of 1,800 ft | **48%** (41% in clean ground, 62% in heavy running sand) | **15% flat** |

### 3.2 After: held-out worlds (285 sites; engine against 5,700 NPC draws)
| | Engine | NPC | KS distance (5% critical) |
|---|---|---|---|
| Lost short of the target | 67.0% | 67.4% | — |
| Days, all holes: p10 / p25 / median / p75 / p90 | 18 / 27 / 44 / 70 / 84 | 16 / 27 / 43 / 66 / 83 | 0.059 (0.083) **pass** |
| Days, completed holes | 29 / 35 / 46 / 77 / 102 | 28 / 35 / 51 / 76 / 100 | 0.075 (0.14) **pass** |
| Days, lost holes | 16 / 22 / 38 / 67 / 77 | 13 / 22 / 40 / 61 / 76 | 0.088 (0.10) **pass** |
| Depth where lost | 284 / 455 / 943 / 1,498 / 1,680 | 212 / 440 / 871 / 1,379 / 1,624 | 0.116 (0.10) **fails narrowly**: the NPC loses holes slightly shallower |
| Oil / gas / dry | 18.2 / 1.8 / 80.0% | 13.8 / 2.1 / 84.1% | Oil about 1.9 standard errors low |
| Lost by running sand passed (none / 1–60 / 61–150 / >150 ft) | 60 / 60 / 77 / 100% | 63 / 61 / 78 / 71% | The heaviest band has 17 sites |

**Reading:**
- Equivalent for how long holes take and how often they are lost, in distribution.
- Two residuals, both small:
  - lost holes end slightly shallower in the NPC model;
  - NPC holes find oil somewhat less often (13.8% against 18.2%; the fitted half gives 16.2 against 18.1).
- The heaviest running sand is under-represented (17 sites); there the NPC model loses fewer holes than the engine.
- These are reported, **not tuned away**. A per-site model of the pay depth relative to the loss risk would close them if wanted (§9).

### 3.3 Defect found and fixed: day work billed past a venture's money
**The defect:** by the day, a venture plans its depth on the county's 35 ft a day. Once its hole's days came from a real pace, a slow hole outran the days its money bought. The settlement invariant test (`settlement.test.ts`) caught it.

**The fix:** physical, not economic. The money buys days, so the hole stops when they run out (`resolveRival`, `maxDays`). No rate or capital changed.

## 4. Lost holes
| | Old | New |
|---|---|---|
| The company's first sites and offsets (pace probe, 668), lost after fishing | 7.3% | 10.6% |
| Other operators' sites, to 1,800 ft (equivalence, 595), lost or stalled | 48% | 67% |
| The company's campaigns (m7), holes ending in "mechanical" loss | 49 | 101 |
| Hired holes (step 4 study), lost | 23.3% | 23.2% |
| NPC holes lost by the foot, earning the contractor nothing (Rush, 81 worlds) | 183 | 435 |

**What drives the rise:**
- The sticking and caving hazards in the engine run **per hour of work on bottom** [CODE]. Neither was recalibrated.
- At the slower pace each foot is exposed about 2–2.5 times as long, so more holes are lost per foot.
- This is strongest in hard rock under open sand. On the reading test's Big Hill crest, the open sand above caves on the tools three times while the bit grinds slowly through the cap rock.

**Is it plausible?** For Jefferson County before 1901, the evidence is that cable-tool holes largely failed:
- Big Hill holes failed "for want of proper appliances and experience" (Oliphant, *MR 1901*);
- Gladys City 1893 was abandoned for "quicksand" and "repeated break-downs in the machinery".

Pennsylvania's lost-hole rate is not in the sources consulted. Whether the hazard should be per hour or per foot is **decision D-5.2-3** (§9).

**Cost of lost holes** (where recorded):
- In the step 5 study, per job: crew days plus fishing (§6).
- In the step 4 study: the contractor's margin on lost holes.

m7 records why holes ended, not what each cost.

## 5. The first hour: time and capital to first oil, bankruptcy and its causes (m7, 960 matched campaigns)
**Design:** the four play profiles of the frozen control, the same 240 worlds each. There is no strike to fund; this is the unaided company.

| Profile | Producing: control → new | Bankrupt before production | Bankrupt after oil | Could not pay to cap a strike | Months to production (median) | Spent to production (median) |
|---|---|---|---|---|---|---|
| Blind | 2.5% → **0.4%** | 97.5% → 99.6% | 0 → 0 | 0 → 0 | 0.4 → 0.7 | $1,370 → $1,478 |
| Informed | 11.7% → **2.9%** | 88.3% → 97.1% | 0 → 0 | 0 → 0 | 5.2 → 6.9 | $1,358 → $1,488 |
| Disciplined | 17.1% → **7.5%** | 78.8% → 90.0% | 0 → 1.2% | 0 → 3 | 5.7 → 6.6 | $1,442 → $1,633 |
| Omniscient (truth) | 50.0% → **23.8%** | 49.6% → 75.8% | 0 → 1.7% | 0 → 4 | 0.5 → 1.1 | $1,326 → $1,546 |
| **All** | **20.3% → 8.6%** | **78.5% → 90.6%** | 0 → 0.7% | 0 → 7 | 0.6 → 1.4 | $1,365 → $1,544 |

**Paired:** 117 campaigns that produced in the control no longer do; 5 produce that did not. Median footage drilled per campaign: 806 → 594 ft.

**Why** (hole outcomes, all profiles):

| Outcome | Control | New |
|---|---|---|
| No oil within reach | 1,509 | 1,470 |
| Running sand | 102 | 159 |
| Mechanical (lost) | 49 | 101 |
| Capital exhausted | 41 | 90 |
| Struck oil | 195 | 90 |

**Reading:**
- The slower pace spends the company's $1,500 (and $300 of credit) on crew days before the pay is reached.
- The longer exposure loses more holes.
- **Even an omniscient player, drilling the best site from truth, now fails three times in four.**
- Seven campaigns strike oil and cannot pay the $80 to cap it: the bank lends 20% of the rig's book and nothing against an uncapped gusher.
- No economic parameter was changed to soften this (C). The first-hour economics belong to the review (§9).
- *Note:* m7's "disciplined" profile and its "within reach" yardstick still reckon a flat 40 ft a day (DESIGN.md §M7). That is an analysis assumption, not game logic, now about 1.5× the calibrated elapsed pace. It flatters "within reach" and is left as it was so the control stays comparable.

## 6. Contracting: profitability, utilization and demand
### 6.1 Other operators' contractors (the Rush, 81 matched strike worlds, five years)
"Old" is the old engine with the same analysis capital through the strike. With it, 90 of the frozen control's 95 worlds are byte-identical.

| | Old | New |
|---|---|---|
| Rival wells / of which oil | 1,331 / 280 (21.0%) | 1,008 / 176 (17.5%) |
| Spuds in the first year | 918 | 767 |
| Most drilling at once (sum of world maxima) | 345 | 302 |
| Contractors who came / went broke / departures / returns | 354 / 5 / 451 / 103 | 324 / **62** / 388 / 126 |
| Margin per job | **+$256** | **−$96** |
| Contractors losing money | 36 of 354 | **239 of 324** |
| Contracts by the foot / by the day | 1,263 / 68 | 702 / **306** |
| Holes lost by the foot | 183 | 435 |
| Idle rig-days | 26,985 | 8,028 |
| Venture waits for a rig, days: p10 / median / p90 | 10 / 38 / 52 | 10 / 42 / 51 |
| The company's worth after five years (median) | $33,835 | $34,586 |

**Reading:**
- Footage contracting at 60¢ a foot, at an evidenced pace and loss rate, **loses money**. This is step 5.1's prediction, now measured in the world:
  - most contractors lose money;
  - they go broke or work by the day;
  - they stand idle far less, because jobs last longer;
  - they ship out.
- The company's own producing wells are unaffected in worth.
- The documented Gulf Coast footage rates ($2–$3 a foot before 1901; `contracting-1876-1903.md` §1) are 3–5× the game's. Revisiting them is reserved for after calibration (C).

### 6.2 The company hires drilling (step 4 study; 64 worlds where all three runs strike)
The company sells its rig after the strike and drills every later hole with a contractor's rig ($700 set aside each).

| | Control (frozen) | Old + capital | New + capital |
|---|---|---|---|
| Hired holes; by the foot / by the day | 1,858; 1,821 / 37 | 1,877; 1,841 / 36 | 1,814; **1,105 / 709** |
| Days per hole: p10 / median / p90 | 10 / 16 / 20 | 10 / 16 / 20 | 13 / **32** / 44 |
| The contractor's own pace (ft a day): p10 / median / p90 | 53 / 74 / 84 | 53 / 74 / 84 | 25 / **28** / 31 |
| Came in / lost | 35.3% / 23.3% | 35.2% / 23.2% | 24.9% / 23.2% |
| Contractor's margin per hole: median (p10); share losing | $337 (−$264); 23.5% | $337 (−$264); 23.5% | **$114 (−$372); 31.9%** |
| The company's wait for a rig (median days) / oil wells | 265 / 591 | 265 / 595 | **487 / 396** |
| Contractors who went broke | 2 | 1 | **67** |

**Reading:**
- The deposit's $700 buys fewer feet of a slower hole.
- Contractors, unable to stand the footage risk of a slow hole, offer day work far more often (`termsForFt` reckons the hole at their learned pace).
- The company waits almost twice as long for a rig, because each rig is on its hole for twice as long.
- Old + capital reproduces the control closely, so the capital is not what moved the new figures.

### 6.3 The company sells drilling (step 5 study; the same 64 worlds)
| Profile | | Control (frozen) | Old + capital | New + capital |
|---|---|---|---|---|
| **By the foot** | Jobs (offers) | 458 | 458 | **346** |
| | Margin per job: median (p10, p90) | $300 (−$324, $518) | $298 (−$324, $518) | **−$57 (−$564, $145)** |
| | Jobs losing money / holes lost | 25.5% / 23.6% | 25.1% / 24.0% | **58.1% / 41.9%** |
| | Crew and fishing spent on lost holes | $31,565 | $31,863 | $52,260 |
| | Days per job: median / p90 | 16 / 24 | 16 / 23 | 27 / 49 |
| **By the day** | Jobs | 518 | 516 | **314** |
| | Margin per job: median (p10) | $180 ($90) | $180 ($88) | $249 ($55) |
| | Jobs losing money / paid short | 3.3% / 156 | 3.3% / 154 | 0% / 55 |
| | Days per job: median / p90 | 21 / 33 | 21 / 33 | 28 / 40 |
| **Utilization** | Rig-days on clients' holes (median of 1,825) | 94 (footage), 135 (day) | 94, 135 | 97, 91 |
| **Mixed** | Footage margin median; jobs losing | $306; 27% | $307; 27% | **−$66; 62%** |
| **Own (counterfactual)** | Worth after 5 years (median); own oil wells | $8,651; 899 | $9,180; 902 | **$2,971; 709** |
| | Contractors broke in the world | 19 | 19 | 126 |

**Reading:**
- **By the foot at 60¢ is now a losing business:** a negative median margin, most jobs losing, and 42% of holes lost. Step 5.1 already marked the control's footage profitability invalidated; this measures it.
- **By the day it pays more per job**, because jobs last longer at the same $21 against $12. But demand falls: fewer offers, because ventures' money buys a fixed number of days and the Rush is cooler.
- **Utilization: still demand-limited.** The rig is idle about 95% of the five years in every profile, so this finding is robust.
- **The counterfactual of drilling its own offsets is far less rewarding** ($9,180 → $2,971 median worth): the same slower, lossier holes on the company's account. Contracting by either form now beats drilling one's own offsets in 58–60 of 64 worlds. That is **because own drilling got worse**, not because contracting got better.

## 7. Rush tempo and its economic consequences
See §6.1 for the matched figures. The Rush starts on the same day: the first rival spud is a median day 54 against 55. It then:
- spuds fewer wells in its first year (−16%);
- finds a third less oil (−37%);
- drills fewer wells at once;
- runs through more contractors' money.

Purchasers' gathering lines open later (median day 62 → 72).

The field golden shows the extreme case. Its Rush has 8 rival wells, all dry, against 16 with 3 oil, and no contractor's rig ever stands idle there, because each ships out the midnight its hole ends.

## 8. Simulation performance and overhead
Measured on the same machine, idle, with the same script on both builds. This is the field golden's five years: the strike, an offset, the Rush, with the same $200.

| | Old | New |
|---|---|---|
| Five simulated years: min / median of 5 runs | 201 / 249 ms | 425 / 451 ms (**about 1.8×**) |
| `resolveRival` per call (20,000 calls, warm caches) | 1.5 ms | 2.7 ms (walks the running-sand profile). About ten a year in a Rush: negligible |
| Save after five years, gzipped (raw) | 15.8 KB (141 KB) | 21.6 KB (214 KB), **+36%** |
| Evidence entries / of which bailer samples | 161 / 80 | 530 / 478 |

**Reading:**
- The engine is costlier per campaign because holes take about 2.5× as long and are simulated tick by tick. Skip and fast speed stay well within a frame budget at this scale (five years in under half a second).
- **Saves grow:** bailing every few feet records about six times as many bailer samples. This is linear in the feet drilled and bounded, but worth a later decision on coalescing repeated samples of the same bed (D-5.2-7).

**Save compatibility:**
- No schema change; existing saves load.
- A save in the middle of a hole continues under the calibrated practice: the rest of the hole is drilled at the new pace.
- No migration is needed, and none was written.

## 9. Decisions for review
| # | Decision | What the evidence shows | Recommendation |
|---|---|---|---|
| D-5.2-1 | **Adopt the calibrated practice** (bailing, rate on bottom, Sunday, breakdowns) as the one drilling model | Pace inside Carll's ranges in distribution (§2). Every delay has a documented cause. Nothing forces an average | Approve |
| D-5.2-2 | **Accept the NPC abstraction's equivalence** | Days and loss rate equivalent on held-out worlds. Two small residuals: lost a little shallower; oil about 4 points low (§3.2) | Approve. Refine the residuals only if a later study is sensitive to them |
| D-5.2-3 | **Sticking and caving hazards: per hour (as now) or per foot?** Neither was calibrated. At the slower pace the per-hour form loses more holes (company 7 → 11%; other operators' sites 48 → 67%) | Gulf Coast cable-tool failure was common (D). No lost-hole rate found for Pennsylvania | **Decide before freezing baselines.** First, a measured sensitivity (per-foot hazards preserving the old per-foot risk), plus a search of Carll's fishing records for a loss rate. No change made here |
| D-5.2-4 | **First-hour economics** | Production falls 20.3% → 8.6%; even truth-guided play fails three times in four. Seven strikes cannot be capped: the bank lends nothing against an uncapped gusher (§5) | Review as its own step, with the era and credit questions. Do not compensate quietly (C). The finishing message ("no oil") is **untrue when a gusher is flowing**: a small honest-text fix is proposed, separate |
| D-5.2-5 | **Contract rates** | By the foot at 60¢ loses money for the company and for NPC contractors. Day work pays (§6) | As already reserved: revisit Gulf Coast footage rates ($2–$3 documented) with the remaining sources |
| D-5.2-6 | **Sunday on the Gulf Coast** | Documented in Pennsylvania (1877). Texas 1890s NF | Keep as a provisional rule; a later order may work Sundays |
| D-5.2-7 | **Save growth** | +36% after five years | Later: coalesce repeated samples of one bed |
| D-5.2-8 | **The test fixtures** (`tests/fixtures/strike.ts`, `tests/e2e/world.ts`) | Scenarios that need money or an idle rig to reach what they test. Each failure they bypass is measured here | Approve as test fixtures, or ask for scenarios rebuilt otherwise |

## 10. Candidate baselines (for explicit approval; none frozen)
| Baseline | Control (kept) | Candidate |
|---|---|---|
| Ten-year golden | `0ec7ccad790c9c` | `14d8cceb6dc90b` |
| Field golden (with the fixture's $200) | `0504016051e85f` | `007efea5e20af5` |
| Version-2 replay | `065856a2f9a063` | `1a18dce9cc913b` |
| m7 first hour (960 campaigns) | `step3-first-hour-27a2052.m7` | this branch's `m7` run, to be frozen only on approval |
| The Rush (strike worlds; now with `STRIKE_CAPITAL=500000`) | `step3-rush-27a2052` | this branch's run (82 strike worlds) |
| Step 4 and step 5 studies | `hire-step4`, `c5-*` | this branch's runs |

**On D-5.2-3:** if the hazard form changes, every candidate above moves again. That is why freezing should wait for that decision.

## 11. Review verification (30 Nov 2026): Sunday, breakdowns, and depth of play
### 11.1 Sunday rest and breakdowns, measured (25 holes, 33 breakdowns; regression tests in `tests/sim/pace.test.ts`)
| Check | Result |
|---|---|
| No hole made on a Sunday | ✓ (0 feet over every Sunday hour sampled) |
| No breakdown begins on a Sunday | ✓ (0) |
| Work in hand finishes on a Sunday | ✓ A repair begun on Saturday may end on Sunday (3 of 33); drilling resumes Monday |
| Causes | All five of the diary's causes occur, each shown at the rig while it is repaired ("The boiler needs repairing; repairing") |
| Repair hours inside each cause's range | ✓ Boiler 7–16 h (6–20); cable 6–8 (5–10); crank box 5–11 (4–12); water well 4–8 (4–8); rig 3–10 (3–10) |
| Recovery | ✓ Every repair ended with the rig making hole again: median 1 h after, at most 21 h (over a Sunday) |
| Rate | About 1 in 13 working days (the test bounds it loosely) |
| **Defect found and fixed** | A rig **nobody worked** (no driller, no hand on the line) broke down as often as a working one: 29 breakdowns in 500 idle days. Now only a working rig breaks down |
| **Second defect found and fixed** (in the preview) | On Sunday the player could still order the crew to work: Bail ran, and the buttons were live, while the gauge read "Striking square". Now bailing, dressing, casing, driving and fishing ordered on a Sunday are refused in the rig's words ("Sunday: the crew rests…"); the buttons are disabled and the gauge reads "The crew rests". Pipe agreed with the driller on a Sunday is recorded and run first thing Monday (a test follows it through) |
| Effect of the fixes | The three candidate hashes moved again (§10). m7: 92 of 960 campaigns differ in detail, producing unchanged at 83 (8.6%); re-run after the Sunday fix: unchanged (8.6% producing, 90.6% bankrupt before production, 7 strikes uncappable). Harnesses that give the driller the rig from the spud are unaffected |

**Verified in the preview** (iPhone 13 and desktop, saves made by the sim at the moment): a breakdown shows "The crank box broke; repairing…" with Feed disabled, and the rig runs again ("The driller is running the tools") when it is repaired; on Sunday the status reads "Sunday: the crew rests. Work begins again at midnight." and play resumes Monday.

**Behaviour to note, not changed:**
- Rig time (the crew's wages) is charged on Sundays.
- The three-day rig-up and pulling casing count Sundays (jobs begun before, running on); a spud may be ordered on Sunday.
- Neither a breakdown nor its repair stops the clock: they are information, not calls for a decision, because there is nothing to decide.

### 11.2 Is the play deeper, or only slower? (the review's primary criterion)
**Measured, the first hour (m7, the scripted profiles' own commands):**

| Profile | Commands per hole (control → new) | Driller's recommendations answered per hole | Borrowing per campaign | Fixed contracts per campaign |
|---|---|---|---|---|
| Informed | 43.4 → 42.7 | 2.98 → 2.31 | 1.75 → 1.80 | 3.07 → 3.16 |
| Disciplined | 56.8 → 59.0 | 3.56 → 3.48 | 1.40 → 1.43 | 1.79 → 1.56 |
| Omniscient | 8.3 → 8.4 | 3.62 → 3.55 | 0.89 → 1.29 | 0.77 → 0.89 |

**Finding: by this measure step 5.2 makes the play slower, not deeper.** Holes take about 2.5× as long, and the number of decisions per hole is unchanged. The added time lies between the same decisions.

**What did gain weight:**
- **Money over time.** A hole now outlasts the company's $1,500, so when to borrow, whether to take the fixed contract, and when to stop are decided with more at stake (§5).
- **Casing timing.** Open sand caves by the hour, so leaving it open while the bit grinds through hard rock now loses holes (§4). Running pipe early is a sharper choice.
- **Choosing ground and depth.** Shallow pay is worth much more than deep (§5), and hiring against owning a rig weighs differently (the wait for a rig nearly doubles, §6.2).

**What is only delay, with no decision attached:**
- **Sunday.** It cannot be worked.
- **Breakdowns.** They cannot be prevented or hurried, and cost nothing but time.
- **Bailing.** The driller does it.

The scripted profiles cannot show whether a human finds the longer holes richer. That needs a playtest of the preview.

**Possible levers, for a later approved step (none built):**
- an order to work Sundays (wages, the crew's goodwill);
- the outfit's condition and a tool dresser, against breakdowns (named as mitigations in `pace.ts`);
- repair choices (a hurried repair against a proper one);
- cash planning shown against the hole's expected days;
- per-foot or per-hour sticking (D-5.2-3), which decides how much casing timing matters.

## 12. P0 and P1 (approved 30 Nov 2026): calibration, the reckoning, Carry on, Stop at
**Scope approved:**
- the opening purse at $2,500;
- sticking by the foot drilled where it comes with making hole, by the hour where time causes it;
- the driller's reckoning;
- "Carry on" until something needs the player;
- a depth to stop at.

P2 (working policies) waits for a human gameplay checkpoint. P3, P4, Origins, contracting reform and step 6 are deferred.

### 12.1 What changed
- **P0, purse.** `STARTING_CASH` is $2,500 (was $1,500). Recorded in `economy1890.ts` with its reason. The $1,500 was set in M2 against the uncalibrated pace.
- **P0, sticking** (`systems/rig.ts`):
  - **By the foot drilled:** the base risk of the tools working on bottom, and a hole choked with cuttings. Coefficients are the first rig's hourly rates over the 4.03 ft an hour on bottom they were set at, which preserves the old per-foot risk.
  - **By the hour:** too much slack line (bad practice whose risk runs while it lasts), and open or running sand caving on the tools.
- **NPC model.** The abstraction was refitted to the engine's new losses (`hidden/rivals.ts`). Hold-out equivalence: days pass (KS 0.066 all, 0.061 completed, 0.09 lost). The same residuals remain: lost depth is slightly shallower (KS 0.134), and oil is 14.1% against 18.2%.
- **P1, the reckoning** (`company/reckoning.ts`, pure; `reckoningFor` in `systems/rig.ts`; `ui/Reckoning.tsx`):
  - **Inputs, public only:** this hole's pace (calendar days, Sundays and delays in); before it has one, about 25 ft a day [D: Carll's Dennis No. 1, 26].
  - **Target:** the depth set, otherwise the geologist's reading.
  - **Cost:** crew days; the next string of pipe when open sand calls for it; fishing as the hole has needed it (the county's 2.1 jobs a thousand feet before it has a record).
  - **Money:** cash in hand, and with the bank's room.
  - **Display:** at the rig and in the field notes.
  - **Warning:** the driller says once when the money first reckons short of the target, and again only after it no longer does.
- **P1, "Carry on"** (the speed control; `app/runtime.ts`):
  - With work in hand it runs until an interrupt, at most 120 days; with nothing going, to the start of next month as before.
  - At the rig it runs 2.5× faster than Skip did (the pace ratio), so a hole takes no longer to watch.
  - With the driller on the rig, news is no longer a stop: the derrick up, tools freed by the jars, tools stuck. His counsel that follows is the stop.
- **P1, "Stop at"** (`rig.stopAt`):
  - The crew holds at the depth set and says so once; rig time runs on.
  - The rig offers "Drill on" or "Plug the hole".
  - The forecast aims at the depth.
- **Fixes found on the way:**
  - The rig view had no "Carry on" (only Pause to 16×).
  - The stop-at form did not submit inside the rig dialog; it is now a button.
  - While holding, the gauge said "Striking square".
  - The forecast's days of money disagreed with the clock bar's (one counted the bank's room); both figures are now stated.
  - The Sunday refusal pre-empted a hired rig's truer refusal.

### 12.2 Acceptance (the criteria relevant to the approved scope)
| # | Criterion | Result |
|---|---|---|
| A1 | First hour 15–25% producing; ladder preserved, each step ≥ 2 points; omniscient ≥ 40% | **20.3%** (control 20.3%). Blind 2.5 / informed 14.2 / disciplined 17.1 / omniscient 47.5. Uncappable strikes 3 (was 7). **Pass** |
| A2 | No added waiting | One press carries a hole to its next decision (runs of up to 68 game days in the test, past month ends). On the map a 40-day hole passes in under a second; at the rig about 15 s, as before. **Pass** |
| A3 | No artificial prompts | Over six holes, driven only by "Carry on", every stop was a decision: counsel on casing, driving, setting pipe, fishing and abandoning; outcomes; the reckoning; the depth reached. Breakdowns, repairs, Sundays, tools freed, derrick up and tools stuck (with the driller on) stop nothing (`tests/app/carry-on.test.ts`). **Pass** |
| A4 | The reckoning is trustworthy | **Days: pass.** 81% / 79% / 86% within ±30% at 250 / 500 / 750 ft (102 holes). **Cost: unbiased** (mean 0.99 / 1.09 / 1.03 of actual) **but 48% / 50% / 58% within ±25%, short of the 75% set.** **Warning: 18 of 21 money-outs warned ≥ 5 days ahead (86%, 90% set), median lead 92 days.** The misses are lump costs a public reckoning cannot see coming: a fishing job ($60), a string the sands demand. A version that projected the hole's early casing forward overshot (mean 1.5×) and was dropped. The 75% and 90% thresholds (set in the proposal) proved stricter than any public forecast can meet in this ground. **Reported, not tuned** |
| A8 | One rule for all operators | Refitted; hold-out equivalence as before (above) |
| A9 | Provenance | The purse, the prior pace, the county's fishing rate and the per-foot conversion are labelled in code [D]/[M]; the reckoning is marked [G] (presentation of the game's own figures) |

**Not applicable here:** A5–A7 (policies, strategies, decision counts) belong to P2 and later. Contracting criteria are deferred until contracting is viable.

### 12.3 Candidate baselines (still for approval)
| Baseline | Candidate |
|---|---|
| Ten-year golden | `17fe6b3417f2f7` |
| Field golden | `1fb9e02fa4d80c` (the $200 fixture is gone: the unaided company now caps its strike, on day 55 with about $1,090) |
| Version-2 replay | `0538463288d307` |
| m7 | This run (`m7-p1`) |
