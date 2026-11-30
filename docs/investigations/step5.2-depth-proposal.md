# Step 5.2 follow-up: gameplay depth (proposal, for review; nothing implemented)

> **Status: P0 and P1 APPROVED and implemented (30 Nov 2026); results in `step5.2-validation.md` §12. P2 waits for a human gameplay checkpoint; P3, P4, Origins, contracting reform and step 6 are deferred.**
> - **The review's finding (30 Nov 2026):** the calibrated pace made holes about 2.5× longer with no more decisions per hole (`step5.2-validation.md` §11.2). This is not acceptable as a gameplay outcome by itself.
> - **The goal:** turn historical operational friction into managerial strategy, not waiting or micromanagement.

**Labels:** [D] documented practice · [I] inference from documents · [G] invented gameplay abstraction · [CODE] existing behaviour · [M] measured here.

## 1. What the measurements say first
### 1.1 The 8.6% first hour is mostly a calibration artefact, not meaningful progression [M]
**What happened to the 117 campaigns that produced in the control and do not now** (m7, 960 matched):

| Why they now fail | Campaigns |
|---|---|
| The hole lost (stuck past saving, caving, running sand) | 77 (66%) |
| Stopped for money with the pay within reach | 23 |
| Struck oil and could not pay the $80 to cap it | 7 |
| Other | 10 |

**Sensitivities** (each run on the same 960 campaigns, game code otherwise unchanged; none committed):

| Variant | Producing | Blind | Informed | Disciplined | Omniscient |
|---|---|---|---|---|---|
| Control (old engine, $1,500) | 20.3% | 2.5 | 11.7 | 17.1 | 50.0 |
| Step 5.2 as built ($1,500) | 8.6% | 0.4 | 2.9 | 7.5 | 23.8 |
| Sticking per foot, working hazard only | 9.2% | 0.4 | 3.3 | 7.9 | 25.0 |
| Sticking per foot, all hazard | 11.5% | 0.4 | 5.8 | 9.6 | 30.0 |
| **Opening purse $2,500** | **19.7%** | 2.5 | **14.2** | 16.2 | 45.8 |
| Opening purse $4,000 | 25.1% | 5.4 | 18.8 | 20.0 | 56.2 |

**Reading:**
- **The binding constraint is money.**
  - At the calibrated pace, a foot costs about $2.52 against $1.75 before (median drilling spend per foot), so $1,500 buys **one** attempt.
  - The $1,500 itself was "calibrated" in M2 against the old, uncalibrated pace (`economy1890.ts` `start.cash`). The original slice planned about $4,000.
- **The sticking hazard matters, but less.** Making it per foot recovers about 3 points.
- **With $2,500 the opening returns to the control's shape** and keeps its gradient: blind 2.5% < informed 14% < disciplined 16% < omniscient 46%. Reading the ground still pays, and blind play still fails.
- **At 8.6%, even truth-guided play fails three times in four, and informed play 97 times in 100.** The first oil, the approved inciting incident, becomes rare for reasons the player mostly cannot act on: a lost hole, or a purse that cannot stretch.
- **Verdict:** an excessively slow and harsh opening, not meaningful progression.

**Recommendation (a decision, not a quiet change, C):**
- Recalibrate the opening capital to the calibrated pace: about $2,500, measured to restore the control's first hour.
- Alternatively, implement the approved-for-modelling *Origins*:
  - Independent at $1,500, the hard mode;
  - Syndicate at about $4,000 for a working interest with a spud obligation (`M10-PLAN.md` §6.6).
- **Decide D-5.2-3** (sticking per hour or per foot) on evidence before freezing baselines.

### 1.2 Where the added time goes, and whether a decision could live there [M]
| Time per hole of 600 ft or more (new) | Days | A decision there today? |
|---|---|---|
| Bit on bottom and bailing | about 27 | No: the driller works it |
| Sunday | 5.7 (13%) | No |
| Rig-up | 3 | No |
| Breakdowns | 0.6 (1.3%) | No |
| Stuck and fishing | 0.6 | Yes (fish or abandon), unchanged |

**Real time:**
- **On the map:** at 16× a 37-day hole takes about 56 s; Skip runs it in 2–3 presses (it stops at each month's end) [CODE].
- **At the rig:** time runs six times slower (`RIG_RATE`), about 5.5 minutes a hole at 16×.

**The problem is decision density, not wall-clock.** A design that only adds buttons to these days would be micromanagement. A design that **prices time** and lets the player **set policy once** turns the days into strategy.

## 2. What exists and can be reused (inspected)
| Need | Existing piece [CODE] | Reuse |
|---|---|---|
| Pace of this hole | `groundOf()` → `paceFtDay` (depth over drilling days), used in the driller's counsel | Forecast pace |
| Expected depth of the pay | The geologist's reading (`expect: lo, hi, basis`), the rise case, the settlers' logs | Forecast target |
| Cost to a depth | `costTo(ft)` in `judgement.ts` (days and cents at this pace); `stringCostCents()` for casing; `COSTS.fishing` | Forecast cost |
| Runway | `positionOf()`: cash, credit room, day rate; `LOW_FUNDS_DAYS` warning | Forecast runway |
| Standing orders | `crew.orders` (authority: ask or judgement, monthly budget) and its UI in the crew sheet | Extend with policies |
| Event-driven time | `engine.advance(..., { stopOnInterrupt })`; Skip (to month end or the first interrupt); interrupts on advice, stuck tools, outcomes, notices | "Carry on until needed" |
| Breakdowns, Sunday | `drilling/pace.ts` (`BREAKDOWN`, `isRestDay`), the tick in `systems/rig.ts` | Policies and condition act here |
| Rig as collateral | `bank.ts`: rig book × 20% advance | Condition can move the book |
| Contractors' learned pace and money | `commercial/contracts.ts` (`termsForFt`, `reckonedDaysAt`, books) | NPC operators follow the same policies, on average |
| Backers | `economy1890.ts` syndicate figures; m7's `SYNDICATE` switch | Origins (approved for modelling only) |

## 3. Proposed design: four parts, one idea
**The idea: the company sets how it works, and the game shows what that costs in days and dollars against the money it has.**
- Decisions are made **at natural moments**: before a spud, when the reckoning changes materially, when a policy's bill comes due.
- They are **not** prompts every few hours.
- Policies are **standing orders**, set once and changed rarely. NPC operators run the same policies (distributionally), so step 5.2's unified rules hold.

### 3.1 The driller's reckoning (financial forecasting) [G presentation of existing figures; P1]
**A line on the rig and in the notes,** updated daily, public information only:

> *"At this pace (about 27 ft a day, 6 days a week), the rock looked for at 900–1,100 ft is about 30–38 working days off, some $480–$610 more with the next string of pipe. The company has $640 and $300 of credit: money for about 45 days. Enough, with little to spare."*

- **Estimated completion:**
  - **Target:** the geologist's range if read; the player's chosen depth if set; otherwise the county's usual depth.
  - **Pace:** this hole's measured pace. Before any hole, the county's observed pace: the mean the Rush's wells show, learned, which replaces the flat 35 in *forecasts only*.
- **Operating cost:**
  - crew-days at the day rate (policies included);
  - the next string of pipe when the driller would want it (from open sand);
  - expected fishing as a share, from the hole's record so far.
- **Runway:** cash, then credit room, at the policy's daily cost, shown as days and as feet.
- **Projected shortfall:** if the runway ends short of the target, the line says so plainly, before it is too late.
  - It names the company's options *that already exist*: borrow, take the fixed contract between holes, stop, or choose a cheaper policy.
- **Not a prompt:** it interrupts once, when the projection first turns short. This replaces the late "money for less than 3 days" warning as the main money signal.
- **Uncertainty is shown as a range** from the geologist's bounds and the pace's spread. It never draws on hidden truth (boundary hygiene, step 1).

### 3.2 Working policies (standing orders) [P2]
| Policy | Options | Trade-off | Historical grounding |
|---|---|---|---|
| **Tours** | Two tours (around the clock, today's behaviour and cost); **one tour** (daylight only) | One tour: about half the footage a day, the crew's cost about 55–60% (one crew and the fire banked at night). Stretches a thin purse, but the hole stays open longer: caving runs per hour | [D] 12-hour tours with a driller and tool dresser each; Beaumont 1901–02 holes "often by day only" (Bull. 212). Cost split [G] |
| **Sunday** | Rest (default); work Sundays | About 15% more footage a week, at a Sunday premium on wages [G] and the outfit worn with no rest day (§3.3) | [D] the Pennsylvania diary kept Sunday; [OPEN] Texas 1890s. The premium and wear are [G] |
| **Maintenance** | Thorough, ordinary (default), lean | Cost and hours a week (lost Sunday, or working time) against condition (§3.3) | [I] rigs were dressed, cables cut back and boilers cleaned; the schedule and costs are [G] |
| **Repairs** | Proper (default), patch | A patch is faster and cheaper and restores less condition | [D] breakdown hours vary widely in the diary; the patch/proper split is [G] |

**Defaults reproduce today's behaviour exactly.** A world that never touches a policy plays as step 5.2 does, so the baselines stay interpretable.

**The policies form three recognisable postures, not individual buttons:**

| Posture | Tours | Sunday | Maintenance | Repairs |
|---|---|---|---|---|
| Push hard | Two | Work | Lean | Patch |
| Steady | Two | Rest | Ordinary | Proper |
| Stretch the money | One | Rest | Thorough | Proper |

### 3.3 Outfit condition and preventive maintenance [P3]
**One condition figure for the outfit** (rig, engine and boiler, cable), 0–100, public at the rig. No per-part micromanagement.
- **Wears with working hours,** faster with Sunday work and lean maintenance.
- **Restored by maintenance** (its standing policy) and by proper repairs.
- **Consequences, each with a cause:**
  - **Breakdowns:** the rate rises as condition falls (the diary's causes and hours, as now).
  - **A worn cable can part with the tools on bottom:** a fishing job rather than a few hours' splice [I]. *This is what makes maintenance matter.* It links equipment to lost holes, the largest cost found in §1.1. In the diary "cable parted" is a delay; that it can drop the tools is a general cable-tool fact [I].
  - **The rig's book value** for the bank's 20% advance follows condition [G]. A run-down outfit borrows less, so maintenance protects credit.
- **Size:** today breakdowns are only 1.3% of time. Condition is worth building *only* together with the cable-parting consequence and the credit link; without them it would be complexity for its own sake.

### 3.4 "Carry on until needed" (time compression) [P1]
- **One control replaces Skip's month-end stop:** time runs (at skip speed) until **something needs the player**:
  - an interrupting event (advice, stuck tools, an outcome, a notice), as now;
  - the reckoning's first turn to short (§3.1);
  - a lease nearing expiry;
  - an offer;
  - a chosen depth reached (a "stop me at N ft" order, the one new order).
- **Breakdowns, repairs and Sundays never stop it.** They show in the log and on the reckoning.
- **At the rig,** the same control runs the rig at skip speed. The slow rig rate stays for players who take the controls by hand.
- **Month-end books and autosave still happen,** without stopping the clock.

### 3.5 What makes the three strategies distinct, and what each needs
| Strategy | How it plays | What makes it viable | Needs |
|---|---|---|---|
| **Aggressive speculation** | Push-hard policies, borrow to the limit, shallow and fast holes, race the Rush to offsets and expiring leases | Speed has value: shared reservoirs are drained by neighbours [CODE M8], leases expire in a year [CODE], the first wells get the early price | §3.1–3.3. Backers (Origins Syndicate) make it a fuller strategy [G, approved for modelling] |
| **Conservative production** | Steady or stretch policies; drill on evidence (the reading), stop by the reckoning, cap, produce, offset slowly | Fewer lost holes and longer runways; oil revenue compounds | §3.1–3.3 |
| **Contract-driven growth** | Rig for hire, day work, later a second rig | **Not viable today:** by the foot at 60¢ loses money, day work is demand-limited (rig idle about 95%), and before a strike there are no ventures | Outside this proposal's scope: Gulf Coast rates (D-5.2-5, $2–$3 documented) and pre-strike demand (step 6, unapproved). Stated so it is not mistaken for solved |

## 4. Priorities and the smallest coherent implementation
| P | Item | Size | Why first |
|---|---|---|---|
| **P0** | **Decisions, not code:** the opening purse (about $2,500) or Origins; D-5.2-3 (sticking per hour or per foot) | Data done (§1.1) | Every later measurement depends on them; otherwise the opening drowns any design's effect |
| **P1** | **The reckoning (§3.1) + Carry on until needed (§3.4)** | Small. A derived, read-only view function in `sim/` (no new state, no schema change), a line in the rig and notes, one runtime change to Skip, a "stop at N ft" order | Gives every money decision its information. Removes waiting without adding choices for their own sake. No baseline moves (presentation and pacing only), except the one new order |
| **P2** | **Working policies: tours and Sunday** (§3.2) | Medium. Two fields on `crew.orders`, schema migration, the tick and the day rate. NPC operators draw a policy mix | The first real cost-versus-time trade, tied to the reckoning. Defaults reproduce today |
| **P3** | **Condition, maintenance and repair policies** (§3.3) | Medium-large. Rig state, migration, cable-parting fishing, bank link | Only worth building with its consequences. Measure P2 first |
| **P4** | Origins (Syndicate backing); contracting viability (rates, step 6) | Separate approvals | Strategy breadth |

**The smallest coherent step that materially improves play: P0 + P1, then P2.** P1 alone makes the long holes legible and quick to get through. P2 makes them a choice.

## 5. Acceptance criteria (measurable, with the harness named)
| # | Criterion | Measure | Target |
|---|---|---|---|
| A1 | The opening is a progression, not a wall | m7, 960 campaigns | 15–25% produce. Gradient preserved: blind < informed < disciplined < omniscient, each step at least 2 points. Omniscient ≥ 40% |
| A2 | No added waiting | Scripted UI playthrough (e2e) of a 1,000 ft hole | With "Carry on until needed": real time ≤ the old engine's at Skip; presses per hole ≤ 3 when nothing needs the player |
| A3 | No artificial prompts | Interrupts per hole, by kind | Each interrupt carries a choice (advice, outcome, shortfall, offer, lease, chosen depth). Breakdowns, repairs and Sundays: 0 interrupts |
| A4 | The reckoning is trustworthy | A pace probe recording the forecast at 25/50/75% of each hole | Completion days within ±30% for ≥ 75% of holes that reach their target; cost within ±25%; a "short" projection precedes ≥ 90% of money-outs by ≥ 5 days |
| A5 | Policies are real trade-offs | A policy grid across 240 worlds (pace and m7 harnesses) | No option dominated on both cost per foot and days per hole. Each posture is on the frontier. Push-hard is fastest but has the most lost holes; stretch has the longest runway |
| A6 | Strategies are distinct and viable | Three scripted strategy profiles over 5 years on the strike worlds (step 2/5 harnesses) | Each beats the passive baseline's median worth in ≥ 40% of worlds; none is best in more than 60% of worlds; each is best in ≥ 20%. Contract growth is reported, not required, until rates and step 6 |
| A7 | Decisions with consequence per hole | m7 command logs: player choices that change cost or time (policy changes, borrow, stop, contract, depth orders) | ≥ 1.5× the step 5.2 count per hole for the disciplined profile, with ≤ the same number of advice prompts |
| A8 | One rule for all operators | Equivalence harness | NPC days and loss rate equivalent under each policy mix (KS within critical, as in validation §3.2) |
| A9 | Honest provenance | Docs | Every new figure labelled [D]/[I]/[G] in `pace.ts` or `economy1890.ts`; no invented figure presented as history |

## 6. Not proposed, on purpose
- **Per-part equipment tracking, tool inventories, crew morale or fatigue meters:** micromanagement without new choices.
- **Random "events" asking for a choice:** artificial prompts.
- **Penalties that exist only to slow play.** Every cost above has a documented kind of cause, even where its size is estimated.
