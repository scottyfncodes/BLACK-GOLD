# Step 5.1: contracting validation (findings and proposals, for review)

> **Status: INVESTIGATION. Nothing in the game was changed.**
> - No rates tuned, no demand added, the lifeline untouched, no baseline re-pinned.
> - The step 5 study (`step5-plan.md` §12) is kept unchanged as the control.
>
> **Evidence:**
> - `docs/research/contracting-1876-1903.md`: cited, with classes D (documented), D-s (seen second-hand), I (inference), NF (not found).
> - A read-only pace probe, `tools/analysis/pace.harness.ts`: 106 company holes on the 95 strike worlds, sampled each game hour.
> - The code.

## 1. Why company holes make about 73 ft a day and NPC holes 35
**Answer: the two models are inconsistent. It is not a legitimate operational difference.** The rigs, crews and ground are the same kind; neither figure was calibrated to evidence.

| | NPC holes (`hidden/rivals.ts`) | Company holes (the full engine) |
|---|---|---|
| How pace is set | A flat 35 ft a day after a 3-day rig-up (`HOLE`, set in M8b as "provisional"; no source) | Emerges, tick by tick, from rates of penetration per rock (clay 9, sand 13, gravel 7 ft an hour, set for the first playable rig, #4), the line's feel, the bit's sharpness and the cuttings |
| Measured (holes of 600 ft or more) | 35 ft a day by construction | **82 ft a day** after rig-up (p10 70, p90 92); 66 including rig-up. The step 4 learned pace, 73, sits between |
| Where the time goes | None (a single number) | Bit on bottom **80%** of the time after rig-up, at about **4.3 ft an hour, around the clock**; bailing 15%; fishing under 3%; casing and dressing about 3% |
| What is missing | Everything but depth | **Non-productive time:** machinery breakdowns, waiting on pipe, fuel or water, slow tours, Sundays, weather. Hard streaks are absent from the rock model |

**Against the evidence** (`contracting-1876-1903.md` §4):
- **Pennsylvania cable tools, 1876–78 (D, Carll):**
  - average **25–45 ft a day of actual drilling**;
  - **best single days 60–101 ft**;
  - about **26 ft a day elapsed** from spud to completion (Dennis No. 1: 1,719 ft in 66 days).
- **Beaumont rotary holes, 1901–02:** "about two months" a well, about 15–20 ft an elapsed day (D, Bull. 212).
- **Corsicana rotary holes in soft ground:** 10–15 days for about 1,000 ft (D).

**What the comparison shows:**
- The NPC figure of 35 sits inside the documented cable-tool average.
- The engine drills every day at about a documented *record* day.
- **The engine is the outlier, by roughly 2×–3× its likely period pace.** The design note "about 60 ft a day … period-plausible" (DESIGN.md, Pace) is not supported by the evidence now in hand.

**A second, smaller inconsistency:**
- NPC holes are lost at a flat 15% whatever the ground (`RIVAL.lossChance`, provisional).
- Company holes are lost according to the ground (sand, quicksand, sticking) and to who decides.
- Step 5 measured 30% lost by the foot on the company's rig.

## 2. Early Texas contracting practice: what the evidence supports
| Question | Evidence (class) | The game now (step 5) | Fit |
|---|---|---|---|
| Footage rate | Pa. 1886–88 60¢; 1897–98 45¢ (D). Corsicana rotary 1900 50–60¢ (D). **Big Hill 1893 $3/ft (D-s); Lucas No. 1 1900 $2/ft (D-s, three secondary sources agree); Beaumont 1902 $4–$4.50, contractor furnishing everything (D)** | 60¢ (documented for Pennsylvania; "estimated" for Texas) | **Probably far too low for Jefferson County's hard ground before 1901** (D-s); right for Pennsylvania and Corsicana |
| Day rate | **NF anywhere** | $21, derived from 60¢ × 35 ft a day | Unsupported; derived |
| Derrick, casing | The owner furnished the rig and the casing (Bradford 1878, D). The company provided casing, the contractor tools and work (Beaumont 1901, D). Later the contractor furnished everything (D) | The venture pays derrick and pipe (D3) | **Supported** for the period before 1901 |
| Fuel, tools, crew | The contractor's (D) | The contractor's (the company's crew at $12 a day) | Supported |
| Lost hole by the foot | *Holmes v. Chartiers* (1891, D-s): with the tools lost, the contractor still recovered the price less damages | Earns nothing | **Not a documented general rule**; contract by contract. [OPEN] |
| Fishing cost | NF | By the foot the contractor's; by the day the venture's | Assumption |
| Payment | On completion (D-s: *Sparks* 1893; the Hamills "in full") | On completion | Supported |
| Credit, liens | No Texas oil-field lien until 1917 (D-s). Drillers sometimes held interests (D, 1876) | Default possible (paid as far as the venture's money goes) | Credit risk supported in kind; magnitude unknown |

## 3. The hired-hole interlock
**What the code does.** While a contractor's rig drills the company's hole, `activeHole` is set, and four checks treat the company's own (idle) rig as busy:
- `company.sellRig`: refuses with "The rig is at work on the …", **which is false**;
- `company.contract` (the lifeline): refuses with "The rig is busy on the company's own well", **also false**;
- `crew.hire`: refuses to change the driller "in the middle of a job", but the company's driller is on no job;
- for hire and accepting an offer: refused.

**The correct behaviour**, by the rig-and-job model: what the company's rig may do depends on the rig's job, not on whether the company has a hole in progress elsewhere.
- **Selling the rig:** allowed. Nothing uses it.
- **Hiring a new driller:** allowed. The company's man is on no hole.
- **The fixed contract:** physically possible; the rig is idle. This touches when the lifeline may be taken, so it is **your decision** (D-5.1-4).
- **For hire and offers: keep refusing.** This is a real engine limit, not a quirk. The engine works one hole in progress at a time (`workedHole`), so a venture's hole and a hired hole cannot run together until M11.

**Smallest safe correction:**
- In `systems/rig.ts`, base three checks on `rigJob(st)`, not `activeHole(st)`: selling the rig, hiring a driller, and (if approved) the lifeline. That is about three lines.
- Give the for-hire refusal a true message ("one hole at a time").
- Add a test for each. The rule is in `tests/sim/rigs.test.ts`; the commands are in `tests/sim/hiring.test.ts`.

**Baseline effect: none expected.** No frozen harness hires a rig. The step 4 study sells its rig before hiring.

## 4. What this means for the step 5 study and for contracting
**Re-pricing the control's own footage jobs** (`c5-footage`, 667 jobs) at an evidenced pace. The feet and pay are kept; the crew's days are recomputed. This is a sensitivity, not a re-run:

| Pace | Margin per job: median (p10) | Losing jobs | Per world, 5 years |
|---|---|---|---|
| As measured (the engine, about 73–82 ft a day) | +$241 (−$312) | 31% | +$1,039 |
| 35 ft a day | +$99 (−$426) | 35% | +$51 |
| 25 ft a day | −$8 (−$520) | 52% | −$785 |

| Step 5 finding | Status after this investigation |
|---|---|
| Footage contracting is profitable on average | **Not valid.** It is an artefact of the engine's pace. At an evidenced pace and 60¢ it breaks even or loses. (At Big Hill's documented $2–$3 it would pay handsomely; the rate is itself unsettled, §2) |
| Day work is low-risk; per-day margin about $9 | **Valid in mechanism** (the $21 rate against the crew's $12 does not depend on pace), but the $21 rate is derived, not documented |
| Clients pay short (30% of day jobs) | **Valid in mechanism** (ventures spend their own money on pipe and fishing, D3/D5). Magnitude provisional; a slower pace means more days against the same money |
| Contracting is demand-limited (rig idle about 93%) | **Robust.** At an evidenced pace each job takes about 2–3× the days, so the rig would be idle about 80–85% of the time, still demand-limited |
| By the foot, the company's incentives cool the Rush | **Direction plausible, magnitude not valid.** Two inconsistent loss models (flat 15% against ground-dependent) and the pace mismatch both feed it |
| Opportunity cost small | Robust (follows from the demand limit) |

**For contracting viability:**
- Under the game's current 60¢ rate, contracting by the foot at an evidenced pace is **not a business but a gamble**, and day work is a thin, steady margin on very few jobs.
- Whether contracting can become "a legitimate standalone strategy" (§10's principle) turns on three things:
  1. demand (step 6, eras);
  2. **the Gulf Coast footage rate**, where the evidence points well above 60¢;
  3. the pace.

  Not on tuning.
- **Step 6 retires the lifeline only if pre-strike demand is "functional".** So contracting economics should rest on a calibrated pace before step 6 is measured.

**Also affected beyond contracting:**
- The company's own drilling: every crew day in the first hour.
- Step 4's hiring study (contractors learned 73).
- The quit counsel's "within reach" test (a flat 40 ft a day).

A pace correction is therefore a **baseline-moving change**. It must be its own approved step, with a new frozen baseline and the current one kept as the control.

## 5. Recommended decisions
| # | Decision | Recommendation |
|---|---|---|
| D-5.1-1 | **One pace model for all holes, calibrated to evidence** | Approve in principle. Implement as **step 5.2**, separately approved, with new frozen baselines (the current ones kept as controls). See §6 |
| D-5.1-2 | Target pace | Anchor to Carll's documented cable-tool averages: **about 25–45 ft a day of actual drilling, about 20–30 ft a day elapsed with ordinary delays.** Mark the Gulf Coast cable-tool pace in quicksand as NF: expect slower, never faster |
| D-5.1-3 | Footage and day rates | **No change now.** Record that the documented Big Hill and Lucas rates ($2–$3) are 3–5× the game's 60¢, and that no day rate was found. Revisit after 5.2 with the remaining sources (Clark & Halbouty; Hamill's memoir); possibly a rate that depends on ground and era |
| D-5.1-4 | The interlock | Approve the smallest correction: selling the rig and hiring a driller follow the rig's job; the for-hire refusal gets a true message. **For you:** may the idle rig take the fixed contract while a contractor drills the company's hole? (Recommended yes: the lifeline's terms are unchanged; only a false block goes) |
| D-5.1-5 | Lost holes by the foot | Keep "earns nothing" for now, marked **[OPEN]** (Holmes, 1891, points to contract-specific outcomes) |
| D-5.1-6 | The step 5 study | Keep it as the control. Report its footage profitability as **invalidated by pace** and its other findings as in §4 |

## 6. Proposed implementation plan (for approval; nothing started)
1. **5.1a: the interlock** (a small PR).
   - Three checks follow `rigJob`; the for-hire message; tests.
   - Gates: unit tests and goldens unchanged; m7, Rush and the step 4 study byte-identical; e2e.
2. **5.2: pace calibration** (its own plan first, then a PR). It moves baselines.
   - **Model.** Keep the engine's on-bottom drilling and add documented kinds of *non-productive time* to the company's holes, each named and estimated where undocumented: breakdowns, waiting on pipe, fuel or water, slow tours. Possibly add slower on-bottom rates in hard streaks (Fenneman). Calibrate the whole to D-5.1-2.
   - **NPC holes.** Derive the resolver's days, and perhaps its loss chance, from the same calibrated model per ground, so both are one model.
   - **Measure, before and after.** The first hour (m7), the Rush, the step 4 and 5 studies against their controls. Freeze new baselines only after review.
   - **Docs.** Update DESIGN's pace note and the quit counsel's 40 ft a day.
3. **Then step 6.** Pre-strike demand, measured on the calibrated foundation.

**Anticipated effects of 5.2 (to be measured, not targeted):**
- **Holes take about 2–3× the days.** At $12 a day, a 1,000-ft hole takes about 32–43 days instead of about 15, and costs about $200–$350 more in crew time.
- **Bankruptcies before production should rise.** The first hour's solvency falls; the frozen first-hour figures (2.5–17% producing) will move.
- **Rival wells finish no faster** (they already run at about 35).
- **The Rush's tempo is largely unchanged.**
- **The company's contracting by the foot becomes marginal at 60¢.**
