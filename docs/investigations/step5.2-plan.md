# Step 5.2: unified drilling simulation (plan and record)

> **Status: IMPLEMENTED ON A BRANCH, FOR REVIEW. Not merged, not deployed** (authorization of 30 Nov 2026: "Do not merge or deploy Step 5.2 until I approve the results").
> - **Starting point:** production `e0e7e17` (step 5.1a, the interlock fix, merged and verified).
> - **Branch:** `claude/black-gold-step-5-2-unified-drilling`.
> - **Results:** `step5.2-validation.md`.
> - **Frozen baselines:** all kept unchanged as controls. Three golden hashes are re-pinned on the branch as **candidates**, with their controls named beside them (§5).
> - **Step 6:** not started.

**Labels:** [CODE] verified code behaviour · [HIST] historical evidence · [EST] estimate · [OPEN] unresolved.

## 1. The authorization (30 Nov 2026), in brief
1. **One set of physical and operational rules** for the player and other operators. Differences come from equipment, personnel, geology, technology, logistics and circumstances.
2. **Calibration targets (Carll):**
   - actual drilling days about 25–45 ft;
   - total elapsed construction about 20–30 ft a day;
   - exceptional days may exceed these.

   They are population targets, not limits.
3. **Delays:**
   - historically plausible, each with an identifiable cause;
   - no arbitrary penalties to force averages;
   - room left for later decisions and equipment that mitigate them.
4. **NPCs** may use an efficient abstraction of the shared model, provided statistical equivalence is demonstrated.
5. **Economics untouched:**
   - no rates, capital or wages changed;
   - no compensating adjustments;
   - consequences measured and reported first.
6. **Validation:** the original and corrected models compared on matched seeds and equivalent scenarios.

## 2. The architecture before (inspected) [CODE]
| Piece | Where | Before 5.2 |
|---|---|---|
| **The company's holes**, own, hired or a client's | `systems/rig.ts`, tick by tick (5-minute ticks) | Bit on bottom at `ROP` (clay 9, sand 13, gravel 7, caprock 2.2, salt 5 ft an hour), slowed by the cuttings in the hole: `fill/(1+fill/5)`. Cuttings: **0.12 ft of fill per foot drilled**, so the bit ran 30–60 ft between bailings. Work every day, around the clock. No breakdowns. Sticking, fishing, casing, driving and caving as modelled since M5–M9 |
| **Other operators' holes** | `hidden/rivals.ts` `resolveRival`, resolved at the spud | A flat **35 ft a day** after a 3-day rig-up. Lost at a **flat 15%**, whatever the ground |
| **The county's public reckoning** | `rush/decide.ts` `HOLE.ftPerDay = 35` | Contract terms, the day-rate derivation, ventures' depth plans. An economic figure |

**Step 5.1 measured the result:**
- the engine drilled about **82 ft a drilling day**, a documented *record* day, every day;
- the NPC model drilled 35;
- they lost holes on different rules.

## 3. What step 5.2 changes
### 3.1 One practice for every hole (`src/sim/drilling/pace.ts`, new)
Each item below is a **documented kind of delay with its cause**. Each is calibrated to the population, never set to force an average.

| Delay | Model | Evidence | Mitigation later |
|---|---|---|---|
| **Cuttings and bailing** | 1.0 ft of fill per foot drilled (was 0.12): the tools are pulled and the hole bailed every few feet, a run of the temper screw. The cushion slows the bit between bailings | Carll §410–418: drilling and bailing alternate [HIST]. The figure is calibrated [EST] | A better bailer, a faster sand reel |
| **Rate on bottom** | The first rig's `ROP` × 0.5. The rocks keep their order | Carll's best 24 hours, 60–101 ft *including* bailing [HIST]. The scale is calibrated [EST] | Heavier tools, a better bit |
| **Sunday** | The crew does not drill on Sunday. Work in hand finishes; nothing new begins. The rig's idle guard and the driller's counsel rest too | The Edenburg diary (1877): Sundays blank [HIST]. Whether Gulf Coast crews kept Sunday in the 1890s: [OPEN] | A future order to work Sundays |
| **Breakdowns** | About 1 in 13 working days of a rig at work. Cause and hours drawn from the diary's own list: cable parted (5–10 h), boiler repairs (6–20 h), crank box (4–12 h), water well (4–8 h), rig repairs (3–10 h). Shown at the rig ("The boiler needs repairing; repairing"), each with its own report | The Edenburg diary [HIST]. The frequency is [EST] from the diary's working days | A better outfit, a tool dresser |

**Unchanged:**
- sticking, fishing, caving, casing, driving and running sand: the same rules, now meeting a slower bit;
- the driller's judgement and counsel: his "at this pace" reckoning already used the hole's own measured pace [CODE];
- all economic parameters.

**UI (minimal, honest):**
- the rig view says "Sunday: the crew rests. Work begins again at midnight." and disables Feed on Sunday;
- a breakdown shows its cause while it is repaired.

### 3.2 Other operators' holes: the same model, resolved (`hidden/rivals.ts`)
`resolveRival` keeps its place and its cost (one call at the spud). Its tables are now measured from the full engine, which drilled other operators' own sites. The method:
- 595 sites taken by the Rush on the strike worlds;
- each drilled by the engine to 1,800 ft, the driller's judgement trusted;
- tables fitted on the even-numbered worlds, checked on the odd ones.

The tables:
- **Lost holes: a per-foot risk**, not a flat chance.
  - The hole is lost where the accumulated risk passes a draw.
  - The risk per 1,000 ft rises with depth: 0.26 to 600 ft; 0.51 to 1,200; 1.17 to 1,500; 2.34 deeper. In the engine a hole is given up at its third sticking past saving, so the risk accumulates with footage.
  - Above 600 ft the risk is 1.23 once more than 50 ft of running sand has been passed. The ground is read from the same hidden running-sand profile the engine drills.
- **Pace: deciles of elapsed ft a day**, for holes finished above 1,200 ft, holes finished deeper, and lost holes. The distribution carries the population's spread, not a single number.
- **By the day, a venture's money buys days, not feet.** Its depth is planned on the county's 35 ft a day (economic, unchanged). If the hole is slower, it stops where the days run out, short of what it was going for.
  - Before 5.2 this could not arise: pace was 35 by construction.
  - The settlement invariant ("no venture billed past its money") caught it.

### 3.3 What is not in step 5.2
- Rates, capital, wages, the lifeline, era economics, rotary tools, M11, Step 6.
- The sticking and caving hazards are **not recalibrated**. §6 asks whether they should be.

## 4. Analysis tools (not in CI)
| Tool | What it measures |
|---|---|
| `tools/analysis/pace.harness.ts` | The company's holes, hour by hour: where the time goes, pace, how holes end. On the strike worlds, with analysis-only capital |
| `tools/analysis/equivalence.harness.ts` | Engine against abstraction on other operators' own sites. `SITES=` re-drills a fixed site list on any build (the matched control); `NPC=1` draws the abstraction alone |
| `STRIKE_CAPITAL=` on `step2`, `step4`, `step5` harnesses | Analysis-only money to see the company's own strike through. The remainder is withdrawn once the strike is capped, and how much was used is recorded. The same strike worlds are compared after a slower first well |

## 5. Tests: what changed and why (nothing weakened to accommodate an unintended change)
**Three kinds of change:**
- **Scenario restated**, where the pace changed what a scenario measures *by design*. Each is commented in place.
- **Marked test fixture**, where a scenario needs money (or an idle rig) to reach what it tests, and the unaided company now fails first. The failure itself is measured in the validation, not hidden. The fixtures are in `tests/fixtures/strike.ts` and `tests/e2e/world.ts`, each labelled "TEST FIXTURE, not a game rule".
- **CANDIDATE**, a golden or an outcome assertion that moved, re-pinned for review with the control beside it.

| Test | Change | Kind |
|---|---|---|
| Field golden (`field.test.ts`) and every test on its strike (`hiring`, `contracting`, `rigs`; e2e `rush`, `contract`, `hire`) | The strike (55 days now) comes in with $41, and the company cannot pay $80 to cap it, so it ends there. The fixture adds $200 opening capital. | Fixture |
| Field golden hash | `0504016051e85f` → `007efea5e20af5` | **Candidate** |
| Field golden "some rival well finds oil" | The Rush there has 8 wells, all dry (16, 3 oil, before). Now asserts the wells have ended | **Candidate** |
| Ten-year golden hash | `0ec7ccad790c9c` → `14d8cceb6dc90b` | **Candidate** |
| Version-2 replay hash | `065856a2f9a063` → `1a18dce9cc913b` (a v2 campaign is drilled under the same practice) | **Candidate** |
| `hiring.test.ts`, e2e `hire` | No contractor's rig ever stands idle in this world's Rush now (each ships out the midnight its hole ends). The fixture keeps the first rig that ships out and could work by the foot in the county | Fixture |
| `hiring.test.ts` cash identity | The hire now spans month-ends, so oil and interest entries for other wells are left out. Still exact | Restated |
| `hiring.test.ts` lost by the foot | At the new pace the old offset reaches its deposit depth. A neighbouring site 0.05 km east is lost in quicksand | Restated |
| `recovery.test.ts`, e2e `guard` (Skip and 16×) | Stopped at exactly three idle hours, and costs exactly its rig time. The bit's settling (about 3 h more at the new rate) is no longer bounded by "4 ticks" | Restated |
| `recovery.test.ts` fast speed | No idle warnings on Sundays, when the crew rests | Restated |
| `stalled.test.ts` | "A week standing still" is measured from when the hole stopped making hole, not from spud + 7 days | Restated |
| `contractors.test.ts` | Rigs stay scarce. Exact accounting: every venture that left the line went to one of the two rigs that came (a rig whose hole is lost early may take a second). At least 2 still wait (was 3) | Restated |
| `migration-v8.test.ts` | A purchaser's line now reaches the field inside the window. The well's own line-run fields are allowed | Restated |
| `rig.test.ts` feed by feel | Twelve hours by hand, unbailed: more than 15 ft (was 20). Feel still beats over-feeding about 8 to 1 | Restated |
| `rig.test.ts` strikes only where oil is | $1,500 reaches no pay in 8 worlds (2 of 8 before). Fixture capital | Fixture |
| `balance.test.ts` skill | Both drillers drill the same holes out (fixture capital). **30 grounds instead of 10**: the capable man's edge narrowed (about 5% a foot, 8% before) and ten grounds no longer resolve it | Restated (stricter) |
| `settlement.test.ts` | Unchanged. It found the day-work defect (§3.2) | — |
| `driven.test.ts` (swaging) | An order to swage that falls on a Sunday waits for Monday (no work is begun on Sunday) | Restated |
| `pace.test.ts` (new) | Sunday: no hole, no breakdown begun, the player's orders refused, pipe agreed then run Monday. Breakdowns: the diary's causes and hours, recovery, rate, none on a rig nobody works | New |
| e2e `reading`, `rise`, `stalled` | A funded campaign (fixture). `reading` and `rise` use a world whose crest hole still reaches the salt. `stalled` accepts the driller's third wording of the same diagnosis | Fixture / restated |

## 6. Open questions for review
These are listed in `step5.2-validation.md` §9 with the evidence.
