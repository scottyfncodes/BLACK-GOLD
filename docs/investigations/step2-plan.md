# Step 2: finite NPC contractors and rigs (implementation plan, for review)

> **Status: APPROVED and implemented** (decisions in §10, implementation record in §11). Steps 3–6 remain unapproved.
> - **Step 1** (boundary hygiene) is merged (PR #29) and verified in production.
> - **Steps 3–6 remain on hold.**
> - **Context:**
>   - `ORIGINS.md` §2 (Rules 5 and 6) and §7 (decisions);
>   - `contract-market-plan.md` §1–§4 (the three classes of information, I1–I8, F1–F5, the sequence);
>   - `DESIGN.md` §3.1.

**Labels used throughout:**
- **[CODE]** verified code behaviour.
- **[HIST]** historical evidence, rated as in `M10-PLAN.md` §5.
- **[HYP]** a design hypothesis.
- **[OPEN]** an unresolved question.

---

## 1. The one thing this step does
**Rival ventures must hire finite drilling capacity** (decision 1). Today a rival well is spudded with no rig at all [CODE: `systems/rig.ts:1216-1250`, `rushDay`]:
- the excitement of public strikes sets a daily chance of a spud;
- a calibrated cap (`RUSH.maxActive` = 6 at once, `RUSH.maxWells` = 60 in all) limits it;
- the hole is resolved cheaply by `resolveRival`.

After step 2:
- A spud needs a **contractor's rig**.
- A rig is in one place, at one job, at a time (I2).
- When no rig is free, the venture **waits**.
- Rigs **come to the county** by rail when ventures have been waiting.

Nothing else changes:
- The cheap resolution of rival holes stays.
- The player's drilling is untouched.
- The player's rig is not in the market; selling drilling is step 5.

## 2. State (minimum)
| State | Fields | Class | Why |
|---|---|---|---|
| **Contractor** | id, name (fictional, of the period), rig: `{ at: wellId \| null }`, arrivedAt | **Public.** A derrick and its crew are seen in Beaumont | Finite capacity is the market |
| **Waiting venture** | operator, survey, site, since | **Public.** Its lease is taken and talked of | Unmet demand is visible, and it is what draws rigs |
| **Pending arrival** | contractor id | Engine schedule only | When a rig will come in is not something Beaumont knows in advance |

Deliberately **absent**:
- **A rig's "busy until":** that would encode the hidden depth (the step 1 leak, I3). A rig is freed by the well's completion event.
- **Money:** contractors' cash and clients' capital arrive with settlement, in step 3. Without payments, a cash field would be decoration.

## 3. Rules [HYP]
1. **A venture forms** as today, from the same public draws: excitement, the operator, the site and the purse. It takes its lease at once, as today.
2. **It is engaged at once if a contractor's rig is free.** Otherwise it waits, publicly: "the X Co. is waiting on a rig for the Y survey".
3. **It is spudded when a rig is free:** first come, first served. Its outcome is resolved then, by the same `resolveRival` from the ground, with the same three draws.
4. **When the well completes,** its rig is free again, at that site.
5. **Arrivals:** while ventures have waited longer than a threshold, one contractor's rig is scheduled to arrive by rail after a delay. One arrival is pending at a time.
6. **No contractors in January 1890.** No oil-well contractor is in the county before a strike.
   - [HIST, DOCUMENTED] The first rig to drill at Spindletop, in 1893, belonged to Walter B. Sharp, a Dallas water-well contractor brought in for the job.
   - So the first venture after a strike waits for the first arrival.
7. **`RUSH.maxActive` is retired.** At most six rivals drilling at once was a calibrated stand-in for capacity, and rig supply now *is* the capacity. `maxWells` (60) stays as a performance bound.
8. **Patience:** a venture that has waited past a limit gives up and releases its lease. The limit is an estimate.
9. **No departures in step 2.**
   - Rigs leave when they cannot pay their way, which needs money (step 3).
   - An interim "idle for N days" rule would be an abstraction built only to be replaced, so none is added.
   - The consequence: in step 2, rigs only accumulate.

**Estimated values**, each to be marked *estimated* in `economy1890.ts`:
- the wait before demand draws a rig;
- the delay by rail;
- patience.

None of them is tuned to a target.

## 4. Decisions requested (each changes what is built)
1. **Notes:** defer contractors' private notes to step 4?
   - Rival holes are resolved cheaply, to a result and a depth, which become public news on the same day. A note in step 2 would hold nothing the public does not.
   - Notes first carry private information when a contractor drills the *player's* hole (step 4).
   - **Recommendation:** defer, rather than store duplicates of public news.
2. **The contractor's driller:** defer to step 4?
   - In step 2 a driller would affect nothing: rival resolution does not use one.
   - It matters when the player hires a contractor (step 4).
   - **Recommendation:** defer.
3. **No departures until step 3** (§3.9)?
4. **Retire `RUSH.maxActive` in favour of rig supply** (§3.7)?
5. **Ignore travel within the county for NPC rigs** (fidelity, not constraint)? The county is about 50 km across. Travel would be a day or two against holes of 30–60 days.
6. **Public news of waiting and arrivals?** The plan assumes both are public. A derrick that does not go up, and a rig unloaded at the depot, are visible.

## 5. Migration (schema 12) and grandfathering (I8)
- **In-flight rival wells** (spudded without a rig) finish as scheduled, untouched.
- **Each in-flight rival well is given a contractor** whose rig is on it, so a mid-Rush save keeps its working capacity:
  - The rigs were evidently in the county.
  - The rig is freed by the existing completion event, so no finishing time is stored (I3).
- **Finished wells** need nothing.
- **Pre-strike saves** have no contractors, as in a new campaign.

## 6. Invariants and tests
| | Test |
|---|---|
| **I2** | Every day: rivals drilling ≤ contractors' rigs, and no rig on two wells (property test over the field golden and the harness worlds) |
| **I3** | The step 1 view-invariance test is extended. Two worlds differing only in a pending rival outcome show the same contractors, rigs and waiting ventures until completion. The `contractors` keys are added to the allow-list (I4) |
| **I5** | Arrivals read only waiting ventures and time. A test confirms the same world with different player cash schedules the same arrivals |
| **I6** | Deterministic. New randomness, if any, on its own keyed stream (`market:*`). The goldens: ten-year unchanged (no strike); field re-pinned *on purpose*, with the cause stated |
| **I8** | Migration tests: in-flight wells keep their schedule; their rigs are freed by completion |
| **F5** | **Pre-strike identity.** In the frozen first-hour baseline, every campaign in which no public strike occurs must be byte-identical. Campaigns with a strike are reported as changed |
| **F3** | **The Rush must not collapse** unintentionally. Re-measured against the M10 baselines: rival wells per world, timing, offsets, drainage, purchasers' lines. Reported, not tuned |

## 7. Measurement (paired against the frozen baselines)
- **m7 first hour:**
  - no-strike campaigns identical (F5);
  - strike campaigns: producing, solvency and worth, reported in full.
- **The M10 closeout and M10b studies:**
  - rival wells in five years;
  - days from strike to first rival spud;
  - lines laid and their lives;
  - the drainage of company tanks by rivals.
- **New:**
  - the rigs in the county over time;
  - waiting time per venture;
  - ventures abandoned for want of a rig.

## 8. Historical research that bears on step 2
| Question | Status |
|---|---|
| How quickly rigs came to a new Gulf Coast field | Not found. After Spindletop "drillers poured in" (secondary, qualitative). Estimated |
| Where contractors came from (Corsicana, Pennsylvania and Ohio, Texas water-well firms) | Partly documented: Corsicana drew Pennsylvania drillers after 1894; the Hamills came from Corsicana by rail in 1900; Sharp from Dallas in 1893 |
| Waiting for rigs in a boom | Not found. To research before the estimates are set |

## 9. Out of scope (held)
- Money, prices and settlement: step 3.
- The player hiring drilling: step 4.
- The player selling drilling: step 5.
- Demand before a strike, and the lifeline: step 6.
- UI beyond news lines; no new panels.

---

## 10. Decisions (approved)
1. Contractors' private notes are deferred to step 4.
2. Contractors' drillers are deferred to step 4.
3. Rig departures are deferred to step 3, when contractor economics exist. Rigs accumulating for now is acceptable.
4. The fixed six-rival cap is retired. Available rigs set NPC drilling capacity.
5. Travel within the county is ignored for NPC rigs.
6. Waiting ventures, rig arrivals and meaningful contractor activity are public news. State transitions are reported, never repeated daily.

**Acceptance criteria:**
- Arrivals answer *sustained* unmet demand, not one rig per waiting venture, and rigs stay scarce in a rush.
- No duplicate, orphaned or stale assignments.
- Deterministic, and compatible with saves.
- No leak of depth, completion date or geology through contractors.
- No change to the player's drilling.
- No speculative economics, and no temporary mechanics.
- Campaigns in which nobody strikes oil stay byte-identical.
- Post-strike differences are reported against the frozen baseline, not tuned.

## 11. Implementation record
**Code:**
- `rush/types.ts`: `Contractor { id, name, arrivedAt, wellId }` and `WaitingVenture { id, operator, surveyId, x, y, since }`, both public. They are optional in `RushState`, created with the first venture after a strike.
- `rush/decide.ts`:
  - `RIGS` (the three estimated values, from `economy1890.ts`);
  - `CONTRACTORS` and `contractorName` (fictional names);
  - `unmetDemand` and `idleRig`;
  - `RUSH.maxActive` retired.
- `commercial/index.ts`: `CommercialState { rigsEnRoute }`, private and not in the view (I4).
- `systems/rig.ts`, `rushDay`, in order:
  1. leases (also held while their venture waits);
  2. `giveUpWaiting`;
  3. `hireIdleRigs` (first come, first served, in arrival order);
  4. `sendForRig` (one rig at a time, only once the oldest venture has waited `rig.demandDays`);
  5. venture formation: a venture with an idle rig is spudded at once; one without waits.
- `spudRival` resolves the hole with the same draws as before, puts the rig on the well, and names the contractor in the spud news.
- `rushDone` frees the rig and rehires it at once, or reports it idle.
- `rush.rigArrives` is a new event.
- **Migration `v11ToV12`** (schema 12): a contractor on every rival well still drilling, freed by that well's end. No finishing time is stored (I3).

**Tests:**
- `tests/sim/contractors.test.ts`:
  - pre-strike untouched;
  - I2 every day for three years, with hire, idle and rehire observed;
  - scarcity (two rigs in two rail periods for five long-waiting ventures);
  - the oldest venture hired first on release;
  - patience;
  - I5 (a $50,000 windfall changes nothing in the Rush);
  - the migration.
- I4 allow-lists extended deliberately (`contractors`, `waiting`); `rigsEnRoute` asserted absent from the view.

**Deviations from the plan, and why:**
1. **Ventures count toward `RUSH.maxWells`** (wells plus waiting), so waiting cannot grow the Rush past its bound.
2. **A venture that gives up releases its lease** unless the operator holds that survey for a well of its own. The news says so.
3. **A freed rig nobody takes is reported** ("stands idle, for hire") as a state transition, per decision 6.
4. **Contractor and venture ids share the Rush's `next` counter,** so ids are unique across everything in the Rush. Rival well ids after a strike therefore differ from the old build's. That is inside the post-strike change.
5. **A layout defect exposed by the new timing was fixed** (`App.tsx`, `styles.css`).
   - On a phone, the fixed clock grows when its status line wraps or the rig line shows. A fixed 150 px allowance then let it cover the last button in the notes. The Rush e2e on iPhone could not press "Ask his driller".
   - The page now reserves the clock's measured height (`--clock-h`, through a ResizeObserver) plus a margin.
   - Pre-existing; the new Rush timing only put a long purchaser notice on screen at that moment.

**Goldens:**
- The ten-year golden is unchanged (no strike).
- The field golden was re-pinned on purpose (`tests/determinism/field.test.ts`):
  - first rival spud day 75, not 31;
  - four contractors in five years;
  - 15 rival wells, not 17 (3 oil either way);
  - the line is laid on day 120 either way, and taken up on day 485, not 455.

The measurements are in the PR.

## 12. Measurements (paired against the frozen baselines)
### The first hour (`tools/analysis/baselines/`, m7, 240 worlds × 4 profiles)
- **F5 holds.** All **765 campaigns in which nobody struck oil are byte-identical** to the frozen baseline. The 131 that differ all had a strike.
- **Solvency and production at three years: no change in any world, for any profile.**
- **End capital rises a little for companies with oil.** Rivals arrive later and drill fewer wells at once, so they draw less of the company's pool sooner.

| Profile | Mean change | 95% CI | Worlds better / worse |
|---|---|---|---|
| Informed | +$321 | $157–598 | 18 / 3 |
| Disciplined | +$514 | $312–883 | 27 / 4 |
| Omniscient | +$1,109 | $737–1,466 | 60 / 14 |

### The Rush (`tools/analysis/step2.harness.ts`, the 95 strike worlds, five years, passive, before vs after)
| Measure | Before (median, p10–p90) | After (median, p10–p90) |
|---|---|---|
| Rival wells in five years | 11 (6–29), mean 15.0 | 11 (6–31), mean 16.3 |
| Rival oil wells | 1 (0–8) | 1 (0–7) |
| Days from the strike to the first rival spud | 10 (2–25) | **54 (46–69)** |
| Rival spuds in the first year | 9 (5–21) | 10 (5–23) |
| Rival wells drilling at once (peak) | 5 (3–6) | 4 (2–6) |
| Worlds with a purchaser's line | 71 | 69 |
| Days to the first line opening | 63 (57–127) | 62 (57–156) |
| Company worth at five years | $28,662 | $31,993 (better in 54 worlds, worse in 9, unchanged in 32) |

**Rigs and waiting (after):**
- **Rigs:** a median of 4 in the county (at most 12), all arriving within the first year. The same at two and five years: none leave until step 3.
- **Waiting:** 912 ventures waited for a rig, a median of 36.5 days (p90 54, at most 81). At most 15 waited at once (median of the worlds' peaks: 4).
- **Scarcity is real:** most ventures wait a month or more.
- **No venture gave up:** no wait reached the 180-day patience.

**The Rush does not collapse (F3).**
- Every world still has one.
- The number of rival wells is unchanged at the median; the mean is slightly higher, because the old cap of six at once is gone.
- Lines come to about as many fields at about the same time.
- What changes is the opening: rivals now come about seven weeks after a strike instead of days, because no contractor is in the county until rigs are sent for.
