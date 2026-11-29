# Step 4: the company hires drilling (plan and implementation record)

> **Status: ACCEPTED (29 Nov 2026), including the deviation in §10.3** (no rig can be summoned before any contractor has come). The study's findings (§10.5–§10.6: pace, the larger Rush, churn, waiting) are preserved for later balancing and **must not be tuned** from the stress run. The record is §10. Steps 5–6 remain unapproved.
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

---

## 10. Implementation record

### 10.1 Decisions as approved
1. **Control by the foot:** the contractor's driller decides fishing and whether a hole is lost. The company never drives a hired rig by hand.
2. **Deposit and refund:** the company sets money aside when it hires; settlement pays the contractor from it and refunds the rest.
3. **Pace learning:** included.
4. **Private notes:** recorded (the contractor's account of each company hole, and the outcome of each rival hole it drilled). Their use in other operators' drilling decisions is deferred to a separately measured step.
5. **Drillers' public records:** rival holes count, limited to what is modeled (wells, oil, dry). Feet, sticking and fishing come only from company holes.
6. **Choosing a rig:** the company picks among idle rigs; with none idle it waits in line with no priority.

### 10.2 What was built ([CODE])
- **Operator/driller separation.** Every ability and judgement call on the active hole now reads the driller of the rig on that well (`drillerOf`): `habits`, `driveTick`, `doAgreed`, `standingCounsel`, `consult`, the swaging outcome. For the company's own rig this is the company's man, and the result is byte-identical (§10.4).
- **Contractors' drillers.** Each contractor has one (`crew.ts` `contractorDriller`, generated from the seed and the contractor's id; no hidden state stored). Old contractors gain theirs in the schema 14 migration.
- **Hiring** (`rig.ts`):
  - `hire.engage {x, y, contractorId, depositCents}`: an idle rig, on land the company holds;
  - `hire.wait`: a place at the back of the line, accepted only when no rig is idle;
  - `hire.cancel`: leave the line;
  - `hire.extend`: set more aside.
  - The company pays its derrick ($350) and posts the deposit to a `deposit` account. The terms are `termsForFt` (the contractor's money against its exposure at its own pace). The deposit sets the limit: whole feet at $0.60 by the foot, whole days at $21 by the day. The least deposit is $315 (15 days).
- **By the foot.**
  - The contractor's driller fishes at the contractor's cost, or gives the hole up as lost. Lost costs the company nothing beyond its derrick and pipe.
  - `rig.fish`, and `rig.abandon` while stuck, are refused to the company.
- **By the day.** Every day is the company's, stuck or not. The company decides fishing, as on its own rig. Its standing orders (ask, or judgement within a monthly allowance) govern the hired driller's spending as they govern its own man's.
- **The company directs the hole.** It decides location, pipe, how deep (setting more aside), and when to stop. A hired well is always worked by its crew: `rig.feed`, `rig.auto`, `rig.bail` and `rig.dress` are refused.
- **At the limit.** At 85% of the limit the company is warned. At the limit the hole ends (dry, unless it has come in).
- **Settlement** (`settleHired`): pays min(bill, deposit) and refunds the rest. It then:
  - updates the contractor's books, and its pace (`fullFeet`, `fullDrillDays`);
  - records the contractor's private note;
  - frees the rig, which takes the next venture in line (the company's included, in its turn).
- **Recovery paths:** `awaitingRig` and `hire`, added only when a contractor is present. Bankruptcy is therefore unchanged before a strike.
- **The view:** `ops.hire`, the offers at the three preset deposits ($400, $700, $1,000), and the company's place in line. `rush.drillerRecords` is public.
- **The UI:**
  - **Field notes:** the "Or hire a contractor's rig" block on a survey's notes: the deposit, then each idle rig with its driller's name, years, remark, county record and the terms at that deposit. "Hire this rig" or "Wait for the next rig", then tap the spot.
  - **Rig view:** the contractor's crew on the tools and the terms. Only pipe, "Set $300 more aside" and "Stop here". No line, no driller toggle; the keyboard is limited to C.
  - **Advice:** texts for hired holes and for waiting in line.

### 10.3 Deviations from the plan
- **The well records its rig as `hired: {contractor, form, depositCents, limitFt, limitDays}`.** The plan proposed `rig: "own" | id`. This field carries the contract too; an absent field means the company's own rig, so old saves need nothing.
- **The company cannot summon a rig before any contractor has come to the county.** §4.1 of the plan allowed the company's own want to bring a rig by rail before a strike. As built, hiring and waiting are refused until a contractor has arrived, which in practice means after a strike. This keeps pre-strike play, and therefore F5, byte-identical. Summoning before a strike belongs with step 6 (demand before a strike). **For review.**
- **Offers reveal the contractor's terms, and so whether it can stand a footage loss.** The form a contractor offers is decided by its private cash (step 3's rule). Quoting terms to a prospective client is something a contractor does, so this is treated as public to the company. It is the only route by which private books reach the view, and it carries one bit. Recorded under I4.

### 10.4 Regression against frozen step 3 (all byte-identical)
| Criterion | Result |
|---|---|
| **F5:** m7 first hour, the 765 campaigns without oil | **765/765 identical** to the pre-market baseline `first-hour-1bf9d90` |
| m7 first hour, all 960 campaigns | **960/960 identical** to `step3-first-hour-27a2052` (the profiles never hire) |
| The Rush, 95 strike worlds, passive, five years | **95/95 identical in every recorded field** to `step3-rush-27a2052` |
| Ten-year golden | `0ec7ccad790c9c`, unchanged |
| Field golden | Re-pinned `0586983f20449a` to `0504016051e85f`. Strip-probe: the dumped world, with contractors' drillers, `drillerRecords` and notes removed, is identical to step 3's |
| Unit tests | 330 pass, including `tests/sim/hiring.test.ts` (10) |
| End to end | `tests/e2e/hire.spec.ts`: hire from the notes, the rig view, settlement, on iPhone 13 and desktop |

### 10.5 New study: a company that hires (`tools/analysis/step4.harness.ts`)
**The profile is a stress test, not a player.** The same 95 strike worlds run for five years after the strike. The company:
- sells its rig;
- hires the first idle rig, or waits in line, with $700 set aside each time;
- drills one hole after another on spots around its strike, while it has $2,000;
- takes every recommendation, never extends a deposit, and caps oil.

It drills many marginal holes, so its worth is not a measure of hiring against owning. That comparison needs a paired own-rig profile drilling the same holes, which was **not measured**.

| Measure | Result |
|---|---|
| Company holes | 2,681 (a median of 29 per world). 2,613 by the foot, 68 by the day |
| Outcomes by the foot | 868 came in. 905 ended dry at the deposit's limit. 701 were lost (27%), at the contractor's cost. 139 other dry |
| Contractor's margin, a company hole by the foot | Median **+$326** on a $700 deposit. p10 −$288, p90 +$496. 714 holes lost money |
| Contractor's margin, a company hole by the day | Median +$135 (p10 +$90). None lost money |
| Contractor's margin per job | Company holes $188 (mean). NPC holes about $262 (median world) |
| **Learned pace** on company holes | Median **73 ft a day** (p10 52, p90 85). The county's public pace is 35 |
| First company hole | By the foot in 95 of 95 worlds |
| Day-work share | 0.8% of the first five holes, 2.9% later |
| Company days in line | Every world waited. Median 288 days over five years (12 per hole); max 1,184 |

**Against the frozen passive baseline (same worlds):**

| Measure | Hiring | Passive (step 3) |
|---|---|---|
| Contractors that came | 604 | 432 |
| Departures | 1,201 (median 12) | 549 (median 5) |
| Returns by rail | 606 | 127 |
| Broke | 9 | 7 |
| Rival wells | 2,732 (median 26) | 1,636 (median 12) |
| Rival oil | 453 | 344 |
| Ventures that gave up for want of a rig | 0 | 0 |

### 10.6 Emergent behaviour (reported, not tuned)
1. **[Fidelity mismatch, reversed] Company holes are made about twice as fast as the county reckons.**
   - The plan's guard (§5) assumed full-fidelity holes would be *slower* than the public 35 ft a day, so contractors would lose by the foot. Measured, they are faster: 73 ft a day.
   - Pace learning therefore makes contractors *more* willing to drill by the foot. Footage does not give way to day work; it dominates further (step 3's concern, amplified).
   - Contractors earn well on company holes, despite 27% lost.
   - Which pace is historically right is **[OPEN]**: either the county's 35 or the company's full model.
2. **The company's activity enlarges the Rush.**
   - Rival wells rise 67% and rival oil 32%. Across worlds, extra rival wells correlate 0.74 with the company's strikes.
   - The likely route **[HYP]** is that the company's strikes raise public excitement, more ventures form, and more rigs are sent for.
3. **Churn is amplified, not lessened.**
   - The plan expected the company's work to keep rigs busy (§8). Instead, more rigs are drawn in by the larger Rush and leave when it slackens: departures ×2.2, returns ×4.8.
   - Idle rig-days barely change (32,740 against 32,378).
4. **The 30-day dispatch equilibrium is now felt by the player.** Every hiring company waited in line, a median of 12 days per hole. This is step 3's concern, now player-visible, as §8 predicted.
5. **Quick footage losses in running sand.**
   - At the field golden's offset, a contractor's driller fished twice and gave the hole up at 310 ft within 7 days.
   - The contractor lost about $204. The company lost only its derrick, and its deposit came back whole.
   - The decision is the contractor's by design. That it comes quickly is a consequence of the drillers' judgement model, which predates step 4.
6. **An unanswered recommendation on a day-work hole leaves it standing at the company's cost.** Advice that lapses is taken as declined, as on the company's own rig, and a stuck hole then waits on the company's order. By the day, that wait is paid daily. This is legitimate and unchanged from own-rig behaviour, but more expensive when hired. (Found while checking the study harness, whose first version let advice lapse. Fixed in the harness; the game is unchanged.)

### 10.7 Not done (held)
- Contractors' notes influencing other operators' site choice (decision 4: a separately measured step).
- Summoning a rig before any contractor has come (§10.3; step 6).
- Steps 5 and 6.
