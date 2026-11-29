# Step 4: the company hires drilling (plan, for review)

> **Status: PROPOSED. Not approved for implementation.** Steps 4–6 remain unapproved.
> - **Starting point:** production `27a2052` (step 3, accepted). Step 3 is frozen as the regression and economic baseline (`tools/analysis/baselines/README.md`). Its balancing concerns are acknowledged and not tuned.
> - **Context:**
>   - `contract-market-plan.md` §1–§4 (information classes, I1–I8, F1–F5, the sequence);
>   - `contract-market.md` §4 (allocating costs by contract form);
>   - `step2-plan.md` and `step3-plan.md`;
>   - `ORIGINS.md` §2 and §7.

**Labels used throughout:**
- **[CODE]** verified code behaviour.
- **[HIST]** historical evidence, rated as in `M10-PLAN.md` §5.
- **[EST]** an estimate, not a historical fact.
- **[HYP]** a design hypothesis.
- **[OPEN]** an unresolved question.

---

## 1. What step 4 introduces, and why
**The company may drill its own well with a contractor's rig, crew and driller,** on the same terms the market offers other operators' ventures.

**Why:**
- It is the decided order: operator/driller separation comes before the company sells drilling (`ORIGINS.md` §7.4).
- It is the first step that lets a company exist without owning a rig, which is how the wildcatter's business identity becomes possible through decisions rather than a class.
- It puts the market's terms, which until now only NPCs have used, in front of the player.

**Four pieces:**
1. **Operator/driller separation** (a refactor, with no change in play for an owned rig).
   - [CODE] Every ability and judgement call on the active hole reads the *company's* driller (`st.crew.driller`):
     - `habits` (`rig.ts:198`): line feel, lapses, when to bail and dress;
     - `driveTick` (`:288`): driving pipe, and the refusal call;
     - `doAgreed` (`:518`);
     - `standingCounsel` (`:543`);
     - `consult` (`:552`): all counsel, the stall check, and the "judgement" orders;
     - the swaging outcome (`:803`).
   - `Well.driller` (the id stored at spud) is read only for the driller's record.
   - These become "the driller of the rig on this well". For an owned rig that is the company's man, so the result is byte-identical.
2. **Contractors' drillers** (deferred from step 2).
   - Each contractor has one driller.
   - His ability is hidden and generated as for the company's candidates (`hidden/drillers.ts`, hired band 0.15–0.95), so no new hidden state is stored.
   - He has a public remark and a public record, like any driller.
3. **The company as a client.**
   - With a lease and no hole going, the company may engage an idle contractor's rig, choosing among those idle.
   - If none is idle, the company joins the queue of waiting ventures, first come, first served, with no priority.
   - Its want counts toward the sustained demand that sends for a rig, as any venture's does.
   - The terms are those step 3 gives every venture (§3).
4. **Contractors' private notes** (decision §7.3, deferred to step 4).
   - A contractor keeps the observations its crew made of every well it drills: the company's, in full fidelity, and other operators', as their cheap resolution gives them (a result and a depth).
   - It reuses `PrivateNote` (`sim/commercial`), which already exists.
   - **The seal holds:** never a sealed outcome, and nothing a crew could not see.

**Not in step 4:**
- The company selling drilling (step 5).
- Demand before a strike, and the fixed lifeline (step 6).
- Two wells at once (M11; one active well remains the rule).
- Prices that move with scarcity.
- Ownership shares.

## 2. How it fits the economic simulation
| Existing system | Step 4's interaction |
|---|---|
| **Contractors, rigs, waiting, arrivals, departures** (steps 2–3) | The company is one more client. Its waiting counts toward sustained demand. A rig it engages is not idle (no keep), and it is freed when the company's well ends |
| **Terms** (`termsFor`) | The same rule: by the foot only when the contractor could stand to lose the hole; otherwise by the day |
| **Capital** | The company **sets aside** a sum for the hole (proposed: a deposit held in the books), just as a venture commits its capital. That sum gives the contract depth under the terms (`affordableFt`), as for any venture. The unused part comes back when the hole is done (I1) |
| **Settlement** (`settlement`) | The same arithmetic. The company's costs are re-posted by well, by contract form (§3) |
| **Contractors' books** | Earn or lose on the company's holes as on any other. A contractor that loses holes by the foot shifts to day work for everyone |
| **Rush excitement** | Unchanged. The company's strikes and dry holes are public as before |
| **Recovery paths / bankruptcy** (`recovery.ts`) | A new path, "hire a rig", exists only when a rig is idle or the company could wait for one, and only with money for the deposit. Before any strike there is no contractor, so this path does not exist and the control case is unchanged (I7) |
| **Fixed contract lifeline** | Untouched (retained until step 6) |
| **The company's own rig** | Unchanged. A company may own one and hire another's, but still drills one well at a time |

## 3. Who decides and who pays (the full engine on the company's hole)
**[HYP]** The operator decides *where*, *how deep*, *when to case or drive*, and *when to stop*. Under footage terms, the contractor decides *how the hole is made*. Costs follow `contract-market.md` §4.

| On the company's hole | By the foot | By the day |
|---|---|---|
| Rig time, crew and driller | Contractor | Company, at the day rate ($21) instead of its own crew's cost |
| The derrick | Company (as any venture) | Company |
| Casing and drive pipe | Company (operator furnishes; [OPEN] period practice) | Company |
| Fishing and swaging jobs | **Contractor, and his driller decides them** | Company, decided as now (orders and counsel) |
| Stuck days | Contractor | Company |
| A hole **lost** (ended while stuck, collapsed or stalled) | Earns the contractor nothing; the company pays only its derrick and pipe | Company pays every day |
| A hole **stopped** by the operator (plugged by choice, or at the contract depth) | Company pays the feet made | Company pays every day |
| Driving the rig by hand (the rig view's line and brake) | Not offered: the crew is the contractor's | Not offered |

**Why the contractor decides the "how" by the foot:** otherwise the operator could order endless fishing at the contractor's expense. That would be a free option, and a guaranteed-loss loop for contractors (F1-like).

**[CODE] Ends are distinguishable today:**
- An operator's choice: "quit", "decide", a plain abandon, or "the money is gone".
- Lost to the ground: stuck, collapsed, stalled.

## 4. Expected emergent behaviour
1. **A company without a rig is viable after a strike.** It pays per foot or per day instead of $900 for a used rig. It cannot hire before a strike unless its own want brings a rig by rail: at least 44 days (30 of sustained want, then 14 by rail), with a deposit set aside.
2. **Owning against hiring becomes a real trade-off:**
   - owning costs capital, plus a $9/day crew and a driller's wage;
   - hiring costs $21/day by the day, or the footage rate;
   - hiring may mean waiting for a rig, and a stranger's driller.
3. **The company's activity keeps rigs in its field.** Jobs from the company lower the idle time that drives departures (step 3, §6.1) in fields where it drills.
4. **Contractors' drillers acquire reputations** from the company's wells: public records, as with the company's own hires.
5. **Bad ground spreads through contractors' books.**
   - A contractor that loses a quicksand hole by the foot on the company's well may fall below its footage threshold.
   - It then offers day work to everyone, and other operators' ventures get shallower holes for their money.
   - The company's ground then affects the Rush through the market, not through any rule.

## 5. Potential unintended consequences (and proposed guards)
| Risk | Why | Proposed guard |
|---|---|---|
| **Footage underpriced for the company's holes** (fidelity mismatch) | Contractors reckon exposure at the county's public pace (35 ft a day). The company's holes are drilled in full fidelity: quicksand, sticking, collapse. So they can take far longer, and by the foot the contractor eats the overrun. The company would get cheap holes, and contractors would go broke on them | **[HYP]** A contractor reckons pace from **its own record** (feet per day over the holes it drilled, from its private notes) once it has one, instead of the public figure. Self-correcting, from its own experience, and a natural first use of the notes. Measured |
| Escrow squeezing the company's cash | A deposit locks money the "money is gone" guard and the recovery paths must see | The deposit is the company's own committed money. Recovery paths count it. The bankruptcy tests cover a company with money tied up in a deposit (I7) |
| Gaming "lost" against "stopped" | The operator might abandon a stuck footage hole to avoid paying | By the foot, stuck holes are the contractor's driller's call, not the operator's (§3) |
| Stalling a day-work rig | Pointless: the operator pays every day | None needed |
| Cornering rigs | The company drills one well at a time, so it can hold at most one rig | None needed until M11 |
| Summoning rigs before a strike, which then churn | The company's want is real paid demand (Gladys City brought a contractor from Dallas, [HIST]), but a summoned rig may leave soon after | Legitimate. Reported, not prevented |
| Information leaking through contractors | A contractor that drilled the company's show knows of it (notes) | Recording notes is decided (§7.3). **Using** them in other operators' site choice changes the Rush, so it is proposed as a separately measured sub-step (§8.4) |
| Drillers' records only from the company's holes | Other operators' holes are resolved cheaply | Proposed: count outcomes (wells, oil, dry) from cheap holes too, but not feet or stuck (not simulated) |

## 6. Historical assumptions and estimated parameters
| Item | Standing |
|---|---|
| Drilling to a contracted depth | [HIST] Documented: the Hamills drilled the Lucas well under contract to 1,200 ft. Rate not found |
| The operator furnishing casing | [OPEN] Pennsylvania practice suggests it; not verified for the Gulf Coast |
| A lost hole earning nothing by the foot | [EST] From the logic of footage contracts; terms not found |
| A deposit or escrow for a contract | [EST] No evidence found. Period practice (payment on completion, or by stages) is [OPEN] |
| The operator directing and the contractor's driller running the tools | [HIST] Documented in kind (Lucas directed the Hamills); the division of decisions is [HYP] |
| Contractors' drillers' ability band | Same as the company's hired candidates (calibrated, `hidden/drillers.ts`) |
| Rates and costs | Unchanged from step 3: footage $0.60 (documented, Pennsylvania), day rate $21 (derived), keep $4, fare $100, arrival money $1,000 (estimated) |

**No new estimated figures are needed**, except the pace learning in §5. It has no constant: it is the contractor's own record.

## 7. Save compatibility and regression criteria
- **Schema 14:**
  - each existing contractor gains a driller, generated deterministically from its id (nothing hidden stored);
  - the company's well gains `rig: "own" | <contractor id>`, defaulting to "own";
  - notes start empty.
- **Grandfathering (I8):** all old saves drill on their own rig, so play is unchanged.

**Regression against frozen step 3:**

| Criterion | Measure | Expected |
|---|---|---|
| **F5** | m7 first hour: campaigns without oil | Byte-identical (the harness profiles never hire) |
| **Step 3 frozen baseline** | `step3-rush-27a2052` and `step3-first-hour-27a2052` | Byte-identical in every economic field. A strip-probe for the added fields (drillers, notes) only, while the company never hires |
| **Goldens** | Ten-year, field | Ten-year unchanged. Field: strip-probe identical, drillers and notes only (the run never hires) |
| **Own-rig play** | Operator/driller refactor | Byte-identical in all existing tests and harnesses |
| **I1** | Deposit and settlement | Every cent between company and contractor conserved; the deposit returned less the bill; never billed past it |
| **I2** | Rig exclusivity | The company's rig, and rigs on company wells, counted |
| **I3 / I4** | Notes, drillers | No sealed outcome in notes; contractors' ability hidden; notes and books absent from the view |
| **I5** | Offers to the company | Not a function of its cash. The deposit is its own commitment; terms depend on the contractor's money |
| **I7** | Recovery paths | Hiring appears only when a rig is idle or wanted with money for it; bankruptcy is complete for a rigless company |
| **F1 / F2** | New study: a company that hires | Contractors' outcomes on company holes include losses, but are not systematically ruinous; hiring is not a free option |

**New measurement (not tuned):**
- a "rigless operator" profile in the harness: sell the rig at the start after a strike, or never own one in a post-strike world;
- contractors' margins on company holes against NPC holes;
- footage share before and after pace learning;
- departures in the company's field against the frozen baseline.

## 8. Step 3's balancing concerns: addressed or amplified?
| Concern (step 3, §6) | Step 4's effect |
|---|---|
| **Churn in slow fields** | **Lessened where the company is active:** its jobs keep rigs working. **Unchanged elsewhere.** It can also be **amplified** before a strike, if the company summons a rig that then leaves |
| **Repeated rail journeys** | The same mechanism. Contractors the company keeps busy make fewer trips |
| **30-day dispatch equilibrium** | **Becomes player-visible.** A company without a rig waits up to about 30 days, plus 14 by rail, when none is idle. That makes it a felt cost, which may be historically fair, or may read as a delay to tune later. Reported, not tuned |
| **Footage dominating** | **Probably reduced, naturally.** Full-fidelity company holes in quicksand make contractors lose by the foot more often, and pace learning (§5) makes them reckon slower holes. Both push towards day work, which the day rate then starts to matter for |
| **Unverified figures** | **The player now feels them directly:** the day rate against the $12 own-crew cost. They are the same figures, but their influence grows, which raises the value of the research in `contract-market-plan.md` §6 |

## 9. Decisions requested
1. **Control under footage:** the contractor's driller decides fishing, and whether a stuck or collapsed hole is lost. The operator decides location, depth, casing and stopping. No driving by hand on hired rigs. Approve?
2. **The deposit:** the company sets aside the hole's money, as ventures do, and gets back what is not billed. Or should it pay as it goes, which gives contractors credit risk on the company?
3. **Pace learning:** contractors reckon pace from their own record. Include it in step 4 as the guard against footage underpricing?
4. **Notes:** recording them is decided. Should *using* them in other operators' site choice come in step 4, or as a separately measured sub-step afterwards?
5. **Drillers' records:** count the outcomes of other operators' cheap holes (wells, oil, dry) too?
6. **Choosing a rig:** the company picks among idle rigs (by driller reputation and terms), while ventures take them in order. Accept the fidelity difference?
