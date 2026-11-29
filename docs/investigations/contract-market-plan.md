# The contract market: architecture and proposed implementation sequence

> **Status: PROPOSED, for review.**
> - Nothing here is implemented. No gameplay has changed.
> - Every gameplay system, parameter, geology version and golden hash stays frozen until a step is approved.
> - **Decisions this builds on:** `contract-market.md` §10 and `ORIGINS.md` §7.
> - **The frozen first-hour baseline:** `tools/analysis/baselines/README.md`.

**Labels used throughout:**
- **[CODE]** verified code behaviour, cited by file and line.
- **[HIST]** historical evidence, rated as in `M10-PLAN.md` §5.
- **[HYP]** a design hypothesis.
- **[OPEN]** an unresolved question.

---

## 1. Three classes of information
The market adds a class that the simulation does not have today.

| Class | What it is | Where it lives | Who may read it |
|---|---|---|---|
| **Hidden geological truth** | The ground: rock, fluids, tanks, seat seals, rival wells' outcomes before they are known, drillers' true ability | `sim/geology/truth`, `sim/hidden` (lint-sealed) [CODE: `eslint.config.js:13`] | The engine's physics only |
| **Private economic state** *(new)* | What a counterparty holds and has not disclosed: a venture's remaining capital, a contractor's cash, private terms | A new `sim/market` private store (proposed). **Not truth, and not public** | The counterparty's own decision rules, and settlement. Never the view or the UI. The company's own private state is its books, which the player sees |
| **Operational observation** | What a party saw by running a rig: depth, cuttings, water, shows, sand, failures | Evidence the engine produces for whoever ran the rig [CODE: `company/account.ts:67`, `provenance: "observed"`] | The observing party, at once (decision 2) |
| **Public information** | What Beaumont could see or hear: derricks, spuds, strikes, dry holes, shipments, lines, posted terms | `RushState`, news, the printed map [CODE: `rush/types.ts`] | Everyone |

### 1.1 The boundary between hidden truth and client capital
- **[CODE] Today:** a rival well's "purse" is a uniform draw, made in the public-side system (`systems/rig.ts:1242`, `ctx.random("rush:purse")`). It is passed into the hidden resolver, where it only sets how deep the well can afford to go (`hidden/rivals.ts:21-22`).
- **The purse is economics, not truth.** As a venture's capital it belongs in private economic state, never in `sim/hidden`. Putting it there would mix two seals that answer to different rules: the player may *learn* truth, but may only *infer* a rival's money.
- **[HYP] The rule:** hidden resolution takes economic inputs (a venture's affordable depth, the contract form, the rig's driller), and returns physical outcomes (result, depth, days, failures). It never writes anything to public or private state before the moment that outcome would be observable.
- **[CODE] A latent leak found by this investigation:**
  - `RivalWell.doneAt` is written into the public `RushState` *at spud* (`systems/rig.ts:1243-1244`).
  - It equals the spud time plus `ceil(3 + depthFt / 35)` days (`hidden/rivals.ts:33`), so it encodes the hidden depth at which the well will end.
  - `RushState` is part of `OperationsView`, the state the UI and `window.blackGold.snapshot()` read (`operations.ts:182`).
  - **Exposure:** no UI reads `doneAt` today, so nothing shows it, and the Rush's own decisions do not use it while a well is drilling (`systems/rig.ts:1205`). It breaks the principle all the same, and a contract market would multiply it: payment schedules and rig release dates are just as revealing.
  - **Step 1 fixes it.**

### 1.2 How operational observations are represented and shared (decision 2)
- **Representation [HYP]:**
  - The engine already produces observed evidence for the party that ran the hole: the account of an ended hole (`company/account.ts:67`), samples, the bailer.
  - Two fields are added to that evidence:
    - `capacity`: did the company see this as the operator or as a contractor?
    - `for`: whose hole it was.
  - Provenance stays `"observed"`. It is first-hand, not hearsay.
- **Use:** the company may act on it at once, as decision 2 allows. Leasing near a client's show is legitimate.
- **Sharing:**
  - The client is owed the log of its own hole.
  - The hole's result becomes public news when it is finished, exactly as today [CODE: `tellNews`, `systems/rig.ts:1249`].
  - Confidentiality agreements and their enforcement are deferred (decision 2).
- **[OPEN] Fidelity gap, flagged for decision:**
  - NPC contractors who drill the *player's* hole would, under equal constraints, also learn from it.
  - In the minimum market they do not: rival site choice reads public news only [CODE: `rush/decide.ts`].
  - The player can then act on observations and NPCs cannot. That is unequal fidelity *and* unequal information.
  - **Options:**
    - accept it, as permitted by the fidelity guardrail;
    - give NPC contractors a private note that biases their next clients' sites;
    - delay the player's own use of what it observes.

---

## 2. Invariants (each to be a test)
| # | Invariant | How it is tested |
|---|---|---|
| I1 | **Conservation.** Every cent paid for drilling leaves one party's capital and enters another's. No money appears for the player's need | A ledger sum over all parties per day, in a property test |
| I2 | **Rig exclusivity.** A rig is at one place and one job at a time. Rival wells drilling ≤ rigs engaged by rivals | A state check every day in the field golden and the harnesses |
| I3 | **No truth before observation.** Nothing in the view or in private state is derived from a hidden outcome before that outcome is observable | A **view-invariance test:** two worlds that differ only in a pending rival outcome produce identical views until the public completion time |
| I4 | **Private stays private.** Counterparties' capital and cash are absent from `OperationsView` and the snapshot | The view's keys are checked against an allow-list |
| I5 | **Opportunity independent of distress.** No market offer is a function of the player's cash, debt or position | Lint: the market's offer generation may not import `company/recovery`, the ledger's balances or the bank. Plus a test: the same world with different player cash generates the same offers |
| I6 | **Determinism.** The same seed and commands give the same state. Market randomness uses its own keyed streams | The existing determinism suite, with the goldens re-pinned only with a strip-probe or a documented cause |
| I7 | **Completeness of recovery.** `recoveryPaths` lists every market path that actually exists, and none that does not. No lifeline is injected | Unit tests on positions with and without offers, and bankruptcy e2e |
| I8 | **Grandfathering.** Saves made before a step keep their in-flight rival wells and contracts on the old rules until they end | Migration tests (the M10a pattern) |

---

## 3. Failure conditions: stop and report, never tune to targets
| # | Condition | Measured by |
|---|---|---|
| F1 | **Guaranteed profit:** a contracting-only company's five-year worth has no losing worlds across matched worlds | A closeout-style study (as `M10-PLAN.md` §8f.1) |
| F2 | **A safer tutorial:** the Driller survives barren worlds through contracting with little variance, so the Operator path is the Driller path plus risk | Barren-world survival and its spread, by profile |
| F3 | **The Rush collapses unintentionally:** finite rigs remove the behaviour that M8 and M10 depend on (offsets, drainage, purchasers' lines) | The M8 and M10 harnesses against the frozen baseline |
| F4 | **A truth leak:** I3 fails | View-invariance tests |
| F5 | **Unintended first-hour change:** a step meant to leave the pre-strike first hour unchanged changes it | `firstHour` records, paired against the frozen baseline |

---

## 4. Proposed implementation sequence
These are the smallest steps, each shipped alone through the established workflow:
- matched worlds;
- regressions;
- re-pinned goldens with their cause;
- documents;
- a PR;
- production.

Each step must stand on its own: if the sequence stopped there, the game would still be coherent.

### Step 0: freeze the baseline (done in this pass; documentation only)
- The `m7` first-hour harness was run on main `1bf9d90`: 240 worlds, the $1,500 start, all four profiles. It is recorded in `tools/analysis/baselines/`.
- The golden hashes are recorded as they stand:
  - ten-year `0ec7ccad790c9c`;
  - field `0735b337e8f2ab`.
- The M10 closeout outputs (`M10-PLAN.md` §8f) and the M10b validation (§8d) are the frozen baselines for the field and the Rush.

### Step 1: boundary hygiene (no change in behaviour)
- **What:**
  - Remove `doneAt` from public `RushState`. The completion time stays in the hidden pending record and the scheduled event.
  - Introduce the private-state store and its lint seal (`sim/market` private: allowed in sim systems, forbidden to UI, render, app and knowledge).
  - Add the I3 and I4 tests.
- **Why first:** every later step writes counterparty state and timing. The boundary must exist before anything is put across it.
- **Acceptance:**
  - Behaviour is identical: the `firstHour` records and the M10 harness outputs are paired-identical.
  - The goldens are re-pinned with a strip-probe showing that only the removed field changed.
  - The save migration drops the field.
- **Dependencies:** none.

### Step 2: finite drilling capacity for rival ventures (decision 1)
- **What:**
  - NPC contractors: a name, one rig (location, busy until), a driller id, and private cash.
  - Rigs come to the county by rail after a delay when demand persists, and leave when idle and short of money.
  - A Rush venture now *needs a rig*. It waits for one if none is free, and gives up after a while.
  - Each engaged rig drills one rival well, resolved cheaply as now: NPC fidelity is lower, with the same constraints.
  - The player's own drilling is untouched.
- **Acceptance:**
  - I2 and I6 hold.
  - **F5:** the pre-strike first hour is paired-identical. Before any strike there are no rivals, so the first hour is unchanged by construction.
  - **F3** is reported: the Rush's timing changes, with rival wells delayed by rig supply. The M8 and M10 metrics are re-measured against the baseline and reported as findings, not tuned.
- **Historical needs:** rig mobility (by rail; the Hamills shipped theirs), and how many contractors served the county. Values marked *estimated* in `economy1890.ts`.
- **Dependencies:** step 1.

### Step 3: ventures with finite capital, and settlement (NPC to NPC)
- **What:**
  - A venture's purse becomes capital, held in private state.
  - Its affordable depth comes from its capital and the expected cost on public facts. Its actual cost comes from the hidden outcome: days, failures, a lost hole.
  - Footage or day terms decide who pays which cost.
  - A venture that cannot pay defaults on its contractor, and a contractor without money leaves.
- **Acceptance:**
  - I1, I3 and I4 hold.
  - Contractors' outcomes vary, including losses.
  - The Rush is re-measured (F3).
- **Historical needs:** Gulf Coast contract terms (casing, payment schedule, lost-hole liability). Where these are unknown, the documented Pennsylvania practice is used, marked *estimated* or *calibrated*.
- **Dependencies:** step 2.

### Step 4: the company sells drilling, and the lifeline is retired
- **What:**
  - When a venture needs a rig and the company's rig is idle, its offer reaches the company (I5).
  - The company's rig drills the client's hole with the full engine (player fidelity). Costs are re-posted by well per the terms. Payment comes from the venture's capital, and may default.
  - Observations are recorded with `capacity: "contractor"` (§1.2).
  - The fixed `company.contract` (30 days, $400, offered only when broke [CODE: `recovery.ts:13-60`]) is **retired**, and `recoveryPaths` lists real offers (I7).
- **The consequence that matters most [CODE + baseline]:**
  - Today, 60% of disciplined and 87% of informed companies take the fixed contract work in their first three years (`M10-PLAN.md` §6.5), so the lifeline carries much of the control case's solvency.
  - Before any strike there are no ventures, so retiring the lifeline *alone* removes recovery in the pre-strike first hour, and solvency falls.
  - That is the honest consequence of "opportunities from world conditions, not distress". It is measured, not hidden, and not rebalanced.
- **[OPEN] Decision before this step:** retire the lifeline only together with a pre-strike source of demand (step 4b), or accept the fall and measure it.
- **Acceptance:**
  - I1, I5 and I7 hold.
  - **F1 and F2** are measured: contracting-only and Driller-path distributions must include losses.
  - The `firstHour` change against the frozen baseline is reported in full.
  - e2e and PLAYCRAFT run on the player-facing flow.
- **Dependencies:** step 3. The ownership mechanic is *not* needed (decision 3).

### Step 4b (optional, by decision): demand before a strike
- **What:** two candidate sources, each finite and local, with neither responding to the player:
  - rare ventures forming on public surface evidence (the printed hills), as Gladys City did in 1892–93;
  - and/or water-well demand.
- **Historical needs (these do affect implementation):**
  - how many ventures formed in Jefferson County and the surrounding counties, 1885–1900;
  - water-well demand around Beaumont.
  - If the evidence stays thin, this step stays unbuilt rather than invented. The 1890 scenario then has almost no contract work before a strike, and that is documented as a property of the scenario.
- **Dependencies:** step 3.

### Step 5: the company hires drilling
- **What:**
  - Any company may hire an NPC contractor's rig for its own well.
  - The operator decides; the contract allocates who pays (`contract-market.md` §4).
  - A company may then exist without a rig of its own, which the Wildcatter origin needs.
- **[CODE] Refactor this requires:**
  - The engine takes the active hole's driller from the *company* crew everywhere (`systems/rig.ts:197`, `286`, `543`, `564`, `801`: `st.crew.driller`), although `Well.driller` already records an id.
  - The driller must be resolved from the rig drilling the well.
  - Ability is already a pure function of seed and id (`hidden/drillers.ts:29`), so a contractor's man needs no new hidden state.
- **Acceptance:**
  - I1 to I7 hold.
  - Counsel and standing orders behave for a hired driller (whose temperament advises whom?) [OPEN].
  - The bankruptcy paths for a company without a rig are complete (I7).
- **Dependencies:** steps 3 and 1. Independent of step 4.

### After the sequence (not proposed here)
- **Origins as starting states** (Wildcatter: no rig; Syndicate: capital calls) await approval of Origins.
- **Ownership shares** (farm-outs, syndicates, promotion) await the ownership mechanic.
- **Rival companies with full books** remain M14.

---

## 5. Measurement plan per step
Each step is paired against the frozen baseline on the same worlds. Results are reported in full, including where they disappoint.

| Step | Harnesses | Expected | Not expected (stop and report) |
|---|---|---|---|
| 1 | m7 `firstHour`, m10a/m10b, closeout | Identical | Any difference |
| 2 | m7 (pre-strike), m8 Rush, m10b lines | Pre-strike identical. Rush timing changes | Rush or lines vanish (F3) |
| 3 | m8, m10b, a new contractor study | Contractors' outcomes include losses | No losing contractor |
| 4 | m7 `firstHour`, a new Driller-path study, PLAYCRAFT | Recovery changes; reported | F1, F2 |
| 5 | A hired-rig study, PLAYCRAFT, e2e | A rigless company can operate | Unloseable or stranded states |

**The first-hour comparison between the Driller and the Wildcatter** waits for Origins to be approved. Its method is fixed in `contract-market.md` §8.

---

## 6. Historical research that affects implementation
| Question | Affects | Status |
|---|---|---|
| Rig mobility: rail, cost, time; contractors in the county | Step 2 | Not found. Estimated if needed |
| Gulf Coast contract terms (casing, payment, lost hole, cancellation) | Steps 3–5 | Not found. Pennsylvania practice documented (footage rates VERIFIED; the 1888 scale VERIFIED) |
| Ventures formed before any strike, 1885–1900 | Step 4b | One documented (Gladys City, 1892–93) |
| Water-well demand around Beaumont | Step 4b | Not found |
| Confidentiality of logs and contractors' use of them | Deferred (decision 2) | Not found |

Unresolved history is marked *estimated* or *calibrated* in `economy1890.ts`, never silently resolved.

---

## 7. Decisions requested
1. Approve step 1, boundary hygiene and the `doneAt` fix, as the first build.
2. How should the lifeline be retired in step 4: together with pre-strike demand (step 4b), or alone, with the fall in solvency measured?
3. The fidelity gap on observations (§1.2): accept it, give NPC contractors a private note, or delay the player's use?
4. Should steps 4 and 5 be ordered as proposed, or should step 5 come first? It is independent of step 4, and it is what a rigless Wildcatter needs.
