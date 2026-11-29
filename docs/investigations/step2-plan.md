# Step 2: finite NPC contractors and rigs (implementation plan, for review)

> **Status: PROPOSED. Not approved for implementation.**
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
