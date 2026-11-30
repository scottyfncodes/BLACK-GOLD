# Step 5: the company sells drilling (plan, decisions and record)

> **Status: APPROVED (29 Nov 2026), decisions in §10; implemented, record §11–§12 (study results PROVISIONAL, D6).** Step 6 remains unapproved.
> - **Starting point:** production `bcc45c5` (step 4 accepted, including the deviation in `step4-plan.md` §10.3: no rig can be summoned before any contractor has come to the county).
> - **Frozen:** step 3 is the regression and economic baseline. Step 4's study findings (pace 73 against 35 ft a day, the larger Rush, churn, waiting) are preserved for later balancing and **not tuned** (decision of 29 Nov 2026).
> - **Context:**
>   - `contract-market-plan.md` §4 (step 5), §7 (decisions);
>   - `step3-plan.md`, `step4-plan.md`;
>   - `player-experience-audit.md` (the separate player-experience track).

**Labels:** [CODE] verified code behaviour · [HIST] historical evidence · [EST] estimate · [HYP] design hypothesis · [OPEN] unresolved.

---

## 1. Scope
**After a strike, the company may put its own rig and crew out for hire to the ventures of the Rush, on the same terms the market's contractors work on.** It is the mirror of step 4: there the company was the client; here it is the contractor.

**In step 5:**
1. **For hire.** A standing order on the company's rig, off by default, with the form the company works on (by the foot or by the day). While the rig stands idle and the order stands, it is one of the county's idle rigs.
2. **Offers.** A venture that would take an idle rig, and reaches the company's in its turn, sends its offer to the company: the operator, the survey and spot, the form, and how deep its money takes the hole. The company accepts or declines (§3, decision D2).
3. **The client's hole is drilled with the full engine**, by the company's own driller and crew. It is the same engine, risks and decisions as the company's own wells, under the client's contract.
4. **Settlement from the venture's capital, with default.** Step 3's `settlement()` and `settle()` are reused, so a venture short of money pays what it has ([CODE] `unpaidCents`).
5. **The client's outcome is public** in the usual way (a rival well that comes in, ends dry or is lost). A producing client well joins the Rush's producers.
6. **What the crew saw is recorded** with `capacity: "contractor"` (§1.2 of the contract-market plan). How the company may use it is decision D4.
7. **The fixed `company.contract` lifeline is retained,** unchanged (decision §7.2; retired only in step 6, if that step's conditions are met).

**Not in step 5:**
- Demand before a strike (step 6). Before a strike there are no ventures, so step 5 cannot change pre-strike play.
- Two rigs or two wells at once (M11; see §7.1).
- Negotiated or market-moving rates.
- Contractors' notes influencing rivals (deferred: its own measured step).
- Any presentation work beyond what the flow needs to be usable (the player-experience track, §8).

## 2. How it works ([CODE] references are to step 4's machinery, reused)
| Piece | Behaviour |
|---|---|
| Joining the market | `bank.forHire = { form, since }`. The rig counts as idle when the order stands, no well of the company's is going, no fixed contract is running and no casing is being pulled |
| Order among idle rigs | `idleRig` takes rigs in the order they came to the county. The company's rig takes its place **as a newcomer would, at the time the order was first given**; withdrawing it gives that place up. Equal constraints: no priority |
| The offer | Built from the venture as for any rig: its capital (`ventureCapitalCents`), and the company's chosen form. Depth is `affordableFt(capital, form)`. The venture pays the derrick from its capital, as now |
| Acceptance window | One day (D2). Declined or lapsed, the venture goes to the next idle rig, or back to the head of the line it held |
| The hole | `st.well` with `client: { ventureId, operator, form, capitalCents, limitFt, limitDays }`. Drilled by the company's driller (`drillerOf` already resolves the rig's man). The player may drive by hand or let the driller work, as on any company well |
| Who decides what (mirror of step 4) | **The company (contractor):** how the line is worked; by the foot, fishing and giving a stuck hole up (at its own cost). **The venture (operator):** where, how deep (its money), casing (pays for pipe its driller recommends; D3), and, by the day, whether to fish or give up a stuck hole. The NPC operator's rule is in D5 |
| Costs | **The company's:** crew days at its own rate, fishing by the foot. **Re-posted to the venture:** the derrick, pipe, and fishing by the day. The ledger gains a `contracting` line, so the books separate contract earnings from the company's own wells |
| The end | At oil, the venture's limit (feet or days), a hole given up, or the operator's stop. The hole becomes a public rival well with its true result (`rush.wells`, `knownAt` now). If oil, the venture caps it and it produces like any rival producer |
| Settlement | `settlement(form, ft, days, lost)`, paid up to the venture's capital. Shortfall is `unpaidCents` on the company's account, with news ("could not pay the company in full") |
| Old saves | Schema 15: `forHire` and `client` are absent (no change in play) |

## 3. Player decisions
1. **Whether to put the rig out for hire, and on what form.**
   - By the foot, the company carries the risk of a lost hole: it earns nothing on it and pays its crew.
   - By the day, the venture carries the risk, and a venture with too little money may not pay.
2. **Each offer: accept or decline** (D2). The company weighs the operator, the spot, the depth, and whether it wants to see that ground.
3. **On the client's hole:**
   - drive by hand or let the driller work;
   - by the foot, fish or give the hole up;
   - stop and withdraw the rig, under each form's terms: by the foot, unpaid; by the day, paid to date.
4. **Between contracting and drilling its own wells.** The rig cannot do both at once. Every client job is a month in which the company's own prospects wait.
5. **Retained:** the fixed lifeline, which a lean company can still take.

## 4. Simulation implications (expected; all to be measured, none tuned)
1. **Supply.**
   - The company's rig adds capacity, so waits shorten and fewer rigs come by rail. The company may take jobs NPC rigs would have had, so NPC idleness and departures may rise.
   - Step 3/4 churn is affected in both directions. Measured against the frozen baseline.
2. **The pace mismatch becomes two-way and player-visible.**
   - Client holes are drilled at the company's full-fidelity pace (73 ft a day in the step 4 study) where NPC holes run at the county's 35.
   - By the day, ventures get deeper holes for their money from the company. By the foot, the company makes about $44 a day against its crew's $12.
   - **Expected consequence:** contracting by the foot looks very profitable for the company. That would be the mismatch's doing, not a finding about 1890s contracting. Reported, not tuned (D6).
3. **Client outcomes come from the ground, not the cheap resolver.** A venture whose hole the company drills may find what the county's resolver would not, or miss what it would. Both are faithful to the truth; they differ in fidelity.
4. **Information.**
   - The company's crew logs the client's hole foot by foot. It learns other operators' ground in full detail, which is strategic knowledge.
   - Historically drillers' knowledge travelled [HYP], but this is exactly the confidentiality question deferred in decision 2 of the contract-market plan (D4).
5. **Default.** Day work that runs long (the company's own stuck days) can outrun a venture's money. The company then learns that clients may not pay.
6. **No change before a strike, by construction:** no ventures, so no offers.

## 5. Dependencies
- **Step 4** (done):
  - `drillerOf`;
  - the hired-well pattern, which becomes the client-well pattern;
  - `settleHired` and the settlement and books machinery;
  - `termsFor`;
  - the queue and `hireIdleRigs`.
- **Step 3:** venture capital, `settlement()`, default.
- **M8b:** the Rush's ventures, public rival wells, producers.
- **Not needed:** the ownership mechanic (decision 3), Origins, step 6.

## 6. Baseline protections and acceptance
| Criterion | Measure | Expected |
|---|---|---|
| **F5** | m7, the campaigns without oil | Byte-identical (no ventures before a strike) |
| Step 3/4 frozen economy | m7 (all 960) and `step3-rush-27a2052` (95 worlds), the rig never put out for hire | **Byte-identical**: the order is off by default, and no RNG stream is consumed unless it is on |
| Goldens | Ten-year; field | Unchanged. No re-pin expected (no state is added unless the order is given) |
| Step 4 hiring | `hiring.test.ts`, `hire.spec.ts` | Unchanged |
| I1 | Venture capital → company, derrick and pipe re-posted | Every cent conserved; never billed past the venture's capital; default recorded |
| I2 | Rig exclusivity | The company's rig on one job: its own, a client's, or the fixed contract |
| I3 / I4 | View | No sealed outcome before it is observed. The venture's capital never shown (the offer says how deep, not how much) |
| I5 | Offers | Not a function of the company's cash or debt. Offers arise from ventures and the idle order only |
| I7 | Recovery paths | Unchanged, plus "put the rig out for hire" only when ventures exist. The fixed lifeline unchanged |
| **F1 / F2** | New **contractor-path study**: after its strike, a company that only contracts (both forms); and a mixed company | Contracting outcomes include losses (lost footage holes, defaults). Not systematically ruinous, and not a free option. Rush effects reported against the frozen baseline |
| Player flow | e2e (iPhone and desktop); PLAYCRAFT on the flow | The offer can be found, understood and answered |

## 7. Conflicts between the audit's direction and the remaining roadmap (resolve now)
The audit and your direction (first oil as the *inciting incident*; building an oil company; the county and industry transforming; Spindletop, 1901, as a milestone) expose four conflicts that are cheaper to decide now than later. A further three need coordination but not a decision now.

### 7.1 One rig, one well: the engine's deepest assumption (decide now)
- [CODE] The company has one rig (`bank.rigOwned`) and one active hole (`st.well`), read about 30 times in `rig.ts` and across nine UI files.
- Step 4 put hired wells into that slot, and step 5 as planned puts client holes there too. Each step makes the single slot more load-bearing.
- **"Building an oil company"** means several rigs, several wells, crews and contractors at once. That is M11, which the contract-market plan leaves "until M11".
- **The choice:**
  - **(a)** build step 5 on the single slot (smallest, fastest), and accept that M11 will rework steps 4 and 5 together;
  - **(b)** first make the company's rig and its job explicit (`rigs: [{ id, job }]`, still one rig), so step 5's client job and step 4's hired job are kinds of job and M11 adds rigs without rework.

  **Recommendation: (b), as step 5's first sub-step.** It is a refactor with byte-identical goldens, of about the size of step 4's operator/driller separation.

### 7.2 History as an event against procedural geology: Spindletop (decide the principle now)
- [CODE] "Big Hill" is a *printed name* on the region's first hill. Whether its dome holds oil is procedural (`isCharged`, maturity × efficiency), so in some worlds Big Hill is dry.
- [HIST] Spindletop was a giant salt-dome field at Big Hill, found on 10 January 1901 by the Hamill brothers with a **rotary** rig and drilling mud, after cable-tool attempts there (Gladys City, 1893–96) failed in the quicksand.
- **A Spindletop milestone therefore touches three simulation foundations:**
  1. **Geology:** must Big Hill hold a giant field in every world, or can history fail to happen?
  2. **Technology:** the drilling engine is cable tools only. Rotary drilling is what made Spindletop possible, and it answers the quicksand problem the game models in detail.
  3. **Economy:**
     - [CODE] every figure in `economy1890.ts` is a constant;
     - [HIST] 1901 brought crude at a few cents a barrel, pipelines, refineries and a town of tens of thousands, which needs parameters that change with the era.

  **Decision needed now, as a principle:**
  - **(i) Exogenous:** history arrives as public events whatever the player does. Big Hill is always charged; 1901 brings rotary rigs, the price collapse and the boom.
  - **(ii) Emergent:** Big Hill may or may not be Spindletop. The era changes only when someone finds it.
  - **(iii) Anchored and emergent (my recommendation):**
    - Big Hill is always a giant, charged dome under deep quicksand, so it is effectively unreachable with cable tools before rotary arrives.
    - Rotary arrives as historical technology (≈1900–01) that anyone may adopt.
    - The great strike can come from the player, a rival, or the Hamills/Lucas venture on its date.

  Whichever principle is chosen, **era-dependent parameters** (figures with dates) become a foundation the remaining steps should be written against. Step 5 itself does not need them.

### 7.3 The pace mismatch becomes visible in step 5 (decide now; no tuning implied)
- Step 4 measured company holes at 73 ft a day against the county's reckoned 35. You directed that it not be tuned.
- **Step 5 is where the player sees it:** the company's rig drills a venture's hole about twice as fast as the venture's other contractors, and contracting by the foot will look unusually profitable.
- **Decision (D6):** proceed with step 5 on the untuned figures and report the contractor path's economics as provisional; or resolve which pace is historically right (research only, no tuning) before step 5's measurements are taken as findings. **Recommendation:** proceed, label the results provisional.

### 7.4 Contracting deepens "more of the same drilling" (coordinate now)
- The audit found the loop past first oil repeats one beat (drill at 16×, answer prompts).
- Step 5 adds *more* drilling of the same kind. The new business identity (a contractor with clients, reputation and risk) will feel like administration unless the player-experience track stages it.
- **Recommendation:** keep step 5's UI minimal (an offer card, terms on the rig, the settlement line) and design the offer as a *person and a choice*, so the player-experience track can dress it later without changing the simulation.

### 7.5 Not conflicts, but to coordinate
1. **Step 6 is the simulation side of "the county is empty before a strike".** Its pre-strike ventures, water wells and so on are exactly what would make the first hour inhabited. Step 6's plan should be written with the player-experience track, because retiring the lifeline will change the first hour most.
2. **"Goal met" at first oil is a simulation outcome** ([CODE] `outcome`), and the harnesses' F1/F2 measures use it. Changing the campaign's arc changes the outcome logic, not the frozen measures, which stay comparable as definitions.
3. **The post-Rush world goes still** (audit §8). No remaining contract-market step adds a long-term driver. Long-term drivers (prices, eras, new fields, markets) belong with §7.2's principle.

## 8. The two tracks
- **Simulation (this plan):** steps 5 and 6, then M11 and the era principle.
- **Player experience:** the audit's priorities, not yet begun.

**Proposed coordination rule:** each simulation step names the moments it creates (for step 5: an offer, a client's strike on the company's rig, a client who cannot pay). The player-experience track stages them later, without changing the simulation.

## 9. Decisions requested
1. **D1, scope:** approve step 5 as in §1–§2, with the fixed lifeline retained.
2. **D2, offers:** may the company decline an offer (a one-day window, passing to the next idle rig)? NPC contractors never decline; this is a fidelity difference in the company's favour. Alternative: accepting is automatic while for hire.
3. **D3, casing and derrick:** the venture pays the derrick and the pipe its driller's recommendations call for (re-posted), as the company paid its own under hire. [OPEN] historically; Pennsylvania practice suggests the operator furnished casing.
4. **D4, confidentiality:** may what the company's crew saw on a client's hole enter the company's own reading of the ground and its sections (marked "drilled for …")? Or is it kept as a sealed contractor's note until a later step decides confidentiality? (Contract-market decision 2 deferred this.)
5. **D5, the NPC operator's rule by the day:** when the company's driller recommends fishing on a day-work hole, the venture pays while its money allows, and gives the hole up when the next fishing job would leave too little to reach its target. Approve, or prefer the company to decide on its behalf?
6. **D6, pace:** proceed untuned, with the contractor path's economics reported as provisional (§7.3)?
7. **D7, engine structure (§7.1):** build step 5 on an explicit rig and job model first (recommended), or on the single well slot?
8. **D8, history principle (§7.2):** exogenous, emergent, or anchored and emergent (recommended), as a principle to write the remaining roadmap against. No implementation implied.

---

## 10. Decisions (29 Nov 2026)
1. **D1:** the scope in §1–§2 is approved. The fixed contract lifeline is unchanged.
2. **D2:** the player may decline offers within a one-day response window. The asymmetry with NPC contractors, who never decline, is intentional and accepted.
3. **D3:** the venture pays for the derrick and the casing. The historical practice remains **[OPEN]** and is recorded as unresolved.
4. **D4:** what the company's crew logs on a client's hole contributes to the company's geological knowledge.
5. **D5:** on day work, the venture funds fishing until its available money is exhausted.
6. **D6:** proceed on the existing, untuned drilling pace. Profitability and competitive effects are labelled **provisional** wherever they are reported.
7. **D7:** an explicit rig-and-job model is established before step 5, as an isolated PR that preserves behaviour and passes every applicable baseline protection.
8. **D8:** the anchored historical mix (§7.2 iii) is adopted as a principle. **It is not implemented in step 5.**

**Product principles recorded with these decisions:**
- **Contract drilling should eventually be a legitimate standalone business strategy,** not merely a temporary way to finance the company's own wells.
- **Historical design distinguishes three kinds of fact:**
  1. anchored physical realities (for example, the giant dome under Big Hill and its quicksand);
  2. historically timed external developments (for example, rotary drilling c. 1900–01);
  3. emergent human outcomes (who strikes, when, and how it goes).
- **Long-term progression runs from hands-on driller to oil company operator.** Delegation should eventually *reduce* repetitive manual work, not simply increase the number of holes the player must manage.

**Implementation sequence:**
1. Record these decisions.
2. The rig-and-job foundation, as an isolated PR with all baseline protections demonstrated before merging.
3. Step 5 on that foundation, in a separate PR.
4. The complete regression suite and the contracting studies.
5. A report of measured effects, deviations, unresolved questions and provisional findings.

**The contracting study distinguishes:**
- operating losses;
- lost holes;
- unpaid receivables;
- cash-flow exposure;
- opportunity cost.

No tuning to manufacture a favourable result.

**Out of scope for this work:**
- M11;
- rotary drilling;
- Spindletop;
- era-dependent economics;
- step 6;
- broader player-experience changes;
- any change to the fixed contract lifeline.

**The UI stays minimal,** but each offer is a transaction with an identifiable person or venture, not an anonymous task.

**Gates:**
- Stop and report if a baseline protection fails.
- Goldens are not regenerated, and assertions are not weakened, to accommodate unintended behavioural change.

---

## 11. Record: the rig-and-job foundation (D7)
**What it is ([CODE] `src/sim/company/rigs.ts`):**
- the `Job` type (idle, own hole, pulling casing, the fixed contract) and `CompanyRig`;
- the questions the engine asks of the rig and of the company's holes:
  - `rigJob`, `companyRigs`;
  - `activeHole` (the company's hole in progress, on its own rig or a hired one), `pulling`;
  - `latestHole`, `companyHoles`, `holesBegun`;
  - `beginHole` (the one way a hole becomes the company's hole in progress).

Every place in `systems/rig.ts` that asked these questions by reading the stored fields now asks the model, with the same checks, in the same order, with the same messages. After the change, nothing in the engine reads the hole slot directly.

**Stored state is unchanged.** The model is read from `bank.rigOwned`, `contract`, `well` and `well.pullingUntil`, so saves, goldens and play are byte-identical. M11 can change what is stored behind these functions rather than every caller.

**Kept apart, as in the world:**
- the rig's **job** (what the company's own rig and crew are doing);
- the company's **hole in progress** (on its own rig or a contractor's).

A hired hole is not a job of the company's rig.

**Step 4 behaviours the model makes visible (preserved exactly here; to be decided in step 5):**
1. A hired hole blocks the company's idle rig from the fixed contract ("The rig is busy on the company's own well"), from being sold ("The rig is at work on …"), and from a new hole of its own (one hole at a time).
2. Foreclosure "seizes the rig" and abandons the company's hole in progress **even when a contractor's rig is drilling it**. The company's deposit is then settled as for a dry hole.

**Gates (all passed before merging; nothing re-pinned):**
| Gate | Result |
|---|---|
| Unit tests, including both goldens | 334 pass; ten-year `0ec7ccad790c9c` and field `0504016051e85f` unchanged |
| F5: m7, campaigns without oil | 765/765 byte-identical to `first-hour-1bf9d90` |
| m7, all campaigns | 960/960 byte-identical to `step3-first-hour-27a2052` |
| The Rush, 95 strike worlds | 95/95 byte-identical to `step3-rush-27a2052` |
| Step 4's hiring study (hired holes exercised heavily) | 95/95 worlds byte-identical to step 4's own run |
| The model against the old rules | `tests/sim/rigs.test.ts`: every day of the field golden's five years, plus each job read from stored state |

---

## 12. Record: step 5 as built

### 12.1 What was built ([CODE])
**For hire** (`contract.forHire {form}`):
- A standing order on the company's rig: by the foot (60¢) or by the day ($21), the market's rates. Off by default.
- The rig takes its place among the county's idle rigs as a newcomer would: after the rigs present when the order was first given (`ForHire.after`), with no priority. With the order off, `nextRig` is exactly step 2's order.

**Offers** (`contract.offer`, an interrupt):
- A venture whose turn reaches the company's rig asks through a named principal (`rush/principals.ts`). This is a deterministic man of the operator's, with a period calling **[EST]**; types, not real people.
- The offer states the survey, the company's terms, and how deep or how long the venture's money goes. The money itself stays private.
- **D2:** the company has one day to answer (`contract.accept`, `contract.decline`).
  - Turned down or lapsed, the venture keeps its place at the head of the line and is not offered to the company again.
  - The venture keeps the money it was drawn with; no second draw.

**The venture's hole:**
- It is the company's rig's job (`Job` kind `client`; `client` slot). It is drilled by the company's crew and driller with the full engine, by hand or by the driller.
- **D3:** the venture pays its derrick and its pipe, out of its own money.
- **D5:** by the day it also pays its fishing, at once and while its money lasts, then gives the hole up.
- By the foot, fishing and giving a stuck hole up are the company's calls and costs.
- The venture's calls (pipe, the hole's cost, drilling on) are decided by its rule. The player may not give them.
- The company may take its rig off (`contract.withdraw`): by the foot it earns nothing; by the day it is paid to date.

**The end:**
- The hole stops where the venture's money does: before feet it cannot pay for, or at the end of the last day it can.
- Settlement uses step 3's `settlement()`: by the foot, the feet made, nothing if lost or left; by the day, every day. It is paid as far as the venture's money goes. Shortfall is recorded, with news.
- The well is public as the venture's: its true outcome and depth, and oil flowing for the venture.

**Knowledge (D4):** the crew's samples and the hole's account become the company's.

**The books:** a new `contracting` account and category. `ContractingBook` holds jobs, paid, short, lost, offers and turned down.

**The UI** (minimal, but each offer a transaction with a person):
- the offer sheet: the principal by name and calling, for the operator, the terms, what he pays, what the company risks, and when an answer is wanted;
- the notes' "Contract drilling" block (for hire, by the foot, by the day; the book);
- at the rig: the venture's terms on top, no pipe button, "Take the rig off";
- the settlement on the result card;
- advice texts.

### 12.2 Deviations from §1–§6
1. **No new recovery path "put the rig out for hire".**
   - §6's I7 row proposed one. Recovery paths decide when a company is finished (`review`).
   - Adding one would have changed post-strike outcomes in the frozen m7 campaigns, and the lifeline is to stay unchanged.
   - Offers are visible in the notes and the advice; the recovery logic is untouched.
2. **A footage job is billed for no more feet than the venture's money covers.** The hole stops two feet short of that, because a tick can make a foot or two; any excess is not billed. As a result, a venture's money never falls short by the foot (§12.4).
3. **Foreclosure fixed.** It now ends the hole the company's own rig is working (its own, or a venture's), never a hole a contractor's rig is drilling. This was step 4 behaviour (step5-plan §11). Tested in `hiring.test.ts`, which fails on the old behaviour.
4. **Unchanged step 4 behaviour:** a hired hole still blocks the company's idle rig from the fixed contract and from being sold (one hole at a time); the lifeline is untouched by decision. Still unresolved.

### 12.3 Defects found during the work (fixed before merge)
1. **Engine messages read "the the X's No. 7".** Operators' names begin with "the". The hole carries the name without the article; the public record keeps it.
2. **Rounding defect** (the step 3 class): a footage job was billed 35¢ past the venture's money, which raised a false "could not pay". Fixed by the exact stops.
3. **Study harness defects** (not the game):
   - The harness let advice lapse (as in step 4).
   - It missed jobs that settled the same day the next offer came (469 of 667 recorded).

   Both were fixed. The figures below are from the corrected run, where offers = jobs booked = jobs recorded = holes on the company's rig, in every profile.

### 12.4 The contracting study (`tools/analysis/step5.harness.ts`): PROVISIONAL (D6)
**Method:**
- The 95 strike worlds, five years after the strike.
- The company takes every recommendation of its driller, including giving a stuck hole up.
- Profiles:
  - **footage**, **day**: contract only;
  - **mixed**: own offset and footage job in turn, declining offers on its own turn;
  - **own**: drills its own offsets, the counterfactual. It is a stress profile, about 30 holes per world.
- Margins are the contract pay less the company's crew time and the fishing it paid. The rig, the driller's wage and idle days are excluded.

| | By the foot | By the day | Mixed (by the foot) |
|---|---|---|---|
| Jobs (per world, median) | 667 (5) | 771 (6) | 612 (5) |
| Rig-days on venture holes / idle (median, of 1,825) | 86 / 1,739 | 135 / 1,690 | 81 / 1,650 (94 own) |
| **Margin per job:** median (p10, p90) | +$241 (−$312, +$497) | +$174 (+$89, +$288) | +$269 (−$348, +$514) |
| Margin, total per world | ≈ $1,040 | ≈ $1,450 | ≈ $960 |
| **Operating losses** (jobs below cost) | 31% (−$54,412 in all) | 2.9% (−$1,420) | 31% |
| **Lost holes** (earn nothing) | 30% (crew and fishing on them: $52,637) | none (the venture carries them) | 28% |
| Withdrawn (the company could not pay its crew) | 27 | 21 | 0 |
| **Unpaid receivables** | none | 230 jobs short (30%), $16,470 in all (about $72 a job) | none |
| **Cash-flow exposure** (outlay before pay): median, p90, max | $240, $420, $1,584 | $240, $384, $648 | $252, $396, $780 |
| Days to payment: median, p90 | 15, 23 | 21, 32 | 16, 23 |
| Worth against the passive baseline (paired median) | +$419 | +$579 | −$1,972 |

**Opportunity cost:**
- Against the own-drilling counterfactual, contracting ends richer in 79–89 of 95 worlds (median +$18,000 to $20,000). This says the own profile is ruinous (a median worth of $1,919, about −$19,000 against passive), **not** that contracting is a strong business.
- The honest measure is in rig-days: contracting occupies 86–135 of 1,825 days. With the rig idle about 93% of the time, it displaces almost none of the company's own drilling. Its value against doing nothing is about +$400 to +$600 over five years, beside the strike well's tens of thousands.

**The Rush, against the frozen passive baseline (same worlds):**

| | Passive (step 3) | By the foot | By the day | Mixed | Own |
|---|---|---|---|---|---|
| Contractors that came | 432 | 141 | 278 | 439 | 695 |
| Departures / returns | 549 / 127 | 143 / 5 | 285 / 13 | 537 / 118 | 1,009 / 337 |
| Rival wells (oil) | 1,636 (344) | 935 (170) | 1,358 (290) | 2,184 (373) | 2,954 (475) |
| Wait for a rig (median days) | 38 | 34 | 37 | 38 | 44 |

**Oil found by ventures' holes:**
- **By the foot:** 14.4% of ventures' holes found oil on the company's rig, against 27.6% on NPC rigs in the same worlds.
- **By the day:** 21.4% on the company's rig, 21.3% on NPC rigs.

### 12.5 Findings (reported, not tuned)
1. **Contract drilling is not yet a standalone business. It is demand-limited.**
   - For hire for five years, the company's rig worked 5–6 jobs and stood idle about 93% of its days.
   - The constraint is the Rush's demand, not the terms. This bears directly on the principle that contracting should become a standalone strategy (§10). It points to demand (step 6, eras, other fields), not to rates.
2. **By the foot, the company's incentives cool the Rush.**
   - The company bears a stuck hole's cost and its driller advises giving it up, so ventures' holes on its rig find oil half as often (14% against 28%).
   - Early in a Rush the company's rig is often the only one in the county, so those early dry and lost holes cool the field's excitement. The result is fewer ventures, fewer rigs sent for (141 against 432) and 43% fewer rival wells.
   - By the day, where the venture carries the risk and keeps fishing (D5), there is no such bias (21% against 21%), and the Rush is about 17% smaller.
   - **[HYP]** The fidelity difference (company holes in full, NPC holes by the cheap resolver) contributes. A real contractor's incentive to give up a footage hole is also historically plausible. **Provisional.**
3. **Day work is low-risk for the company, but clients pay short.**
   - Only 2.9% of jobs lost money. But 30% of ventures could not pay in full, about $72 a job, because they spent their own money on pipe and fishing (D3, D5) before settling with the rig.
   - Credit risk emerges from the venture's own spending, not from a rule.
4. **Footage is a bet.** Seven jobs in ten pay well; three in ten are lost at a median cost of about $260. The p10 margin is −$312.
5. **Cash-flow exposure is small per job but matters to a lean company.**
   - Each job costs about $240 to $420 of crew time before it pays, two to three weeks later.
   - 27 footage and 21 day jobs were abandoned because the company could not pay its crew. By the foot that earned nothing. This happened early after the strike, before oil money came in.
6. **Pace (D6):** all margins and competitive effects above rest on company holes being made at about twice the county's reckoned pace. **Provisional.**

### 12.6 Gates (nothing re-pinned)
| Gate | Result |
|---|---|
| Unit tests, both goldens | All pass; ten-year and field goldens unchanged (the rig not for hire changes nothing) |
| F5 / m7 | 765/765 and 960/960 byte-identical |
| The Rush, 95 worlds | 95/95 byte-identical to `step3-rush-27a2052` |
| Step 4's hiring study | 95/95 byte-identical |
| New tests | `contracting.test.ts` (8): offers, no priority, the deadline and its lapse, turning down, footage and day settlement, conservation, D3/D4/D5, withdrawal, I5. The I4 allow-list also gains `contracting`, and `ventureCapital` is asserted private |
| End to end | `contract.spec.ts` on iPhone 13 and desktop |
| PLAYCRAFT | Not applicable to this flow: it plays from the opening, and offers come only months after a strike. The flow is covered by the e2e test and by screenshots reviewed on phone and desktop |

### 12.7 Unresolved
> **Step 5.1** (`step5.1-validation.md`) has since examined the pace, the period practice and the interlock. The footage profitability above is **invalidated by pace** (§4 there); the other findings stand as qualified there.

- Historical contract practice: who furnished the derrick and casing (D3 **[OPEN]**); payment terms and credit (ventures here pay at completion from their own money).
- Which drilling pace is right (D6).
- The hired-hole interlocks with the fixed contract and selling the rig (§12.2.4).
- Whether a footage contractor's incentive to give holes up should differ by driller temperament (here the company takes every recommendation).
