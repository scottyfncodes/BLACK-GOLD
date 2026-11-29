# Step 3: client capital, settlement, contractor economics and departures (implementation record)

> **Status: APPROVED and implemented.** Steps 4–6 remain unapproved.
> - **Built from:** the verified production build `76d2b66`.
> - **Context:** `contract-market-plan.md` §4 (step 3), `step2-plan.md`, `ORIGINS.md` §2 and §7.

**Labels used throughout:**
- **[CODE]** verified code behaviour.
- **[HIST]** historical evidence, rated as in `M10-PLAN.md` §5.
- **[EST]** an estimate, not a historical fact.
- **[OPEN]** an unresolved question.

## 1. What this step does
Money now passes between other operators' ventures and the contractors who drill for them. Contractors and rigs are persistent economic actors. They:
- come to the county;
- earn and lose money;
- stand idle at a cost;
- leave;
- come back.

The player's drilling is unchanged.

## 2. The model
| Piece | Rule | Where |
|---|---|---|
| **A venture's capital** | The purse each venture has always drawn, now as money: a derrick ($350, the same as the company's own) plus 1,400–2,200 ft at the footage rate. These were the depths purses reached before this step (calibrated) | `commercial/contracts.ts`, `ventureCapitalCents` |
| **Terms** | A contractor drills **by the foot** only when its own money could stand to lose this hole: cash ≥ the working cost of drilling it. Otherwise it drills **by the day**. By the foot, a lost hole earns it nothing. By the day, the venture pays every day. No negotiation | `termsFor`, `settlement` |
| **Depth** | What the capital buys under those terms, in whole feet and whole days, so that no venture is billed past its money | `affordableFt` |
| **Settlement** | When the hole is done, the venture pays, as far as its money goes | `systems/rig.ts`, `settle` |
| **Idle rigs** | Cost their contractor its keep every day | `idleRigsDay` |
| **Leaving** | An idle contractor leaves "broke" when its money is down to the rail fare; its outfit is sold and it never returns. It leaves "slack" when the keep it would pay while waiting for its turn at work costs more than a job clears plus the fare out. Its turn counts the idle rigs ahead of it at the field's present draw (public excitement: ventures a day). A job's worth is its own average margin, or a middling day-work hole before it has one | `contracts.ts`, `leaves` |
| **Return** | When a rig is sent for (sustained want, as in step 2), a contractor that left "slack" with the fare in hand is the one that comes back, with its books and its record. Only otherwise does a new contractor come | `rigArrives` |
| **Public** | Arrivals, departures (and why: "too little work" or "money spent, outfit sold"), returns, and any venture that could not pay in full | News |
| **Private** (`sim/commercial`) | Books (cash, earned, spent, jobs, holes lost by the foot, unpaid, margin), contracts, rigs en route | Not in the view (I4) |

## 3. Figures (`economy1890.ts`)
| Figure | Value | Standing |
|---|---|---|
| Footage rate | $0.60/ft | [HIST] Documented for western Pennsylvania, 1886–88 (VERIFIED, NBER 1966). [EST] Its use for Jefferson County in 1890 is an estimate; no Gulf Coast rate was found |
| Day rate | $21/day | Derived: the footage rate × the 35 ft a day rival holes are made (calibrated). Day work in the 1890s was not found |
| Working day cost | $12/day | [EST] The company's own day rate for its crew and an ordinary driller |
| Idle day cost | $4/day | [EST] The driller kept on, the crew laid off, the outfit kept up |
| A newcomer's working money | $1,000 | [EST] About three months of a working rig's costs |
| Rail, either way | $100 | [EST] No freight rate for a rig found |

## 4. Defects found during the work, and fixed
1. **Billing past a venture's money by cents** (found in the golden run).
   - The depth a venture could afford was worked out from fractional days, but the resolution of rival holes rounds feet and rounds days up. Ventures "could not pay in full" by 1–89 cents.
   - **Fixed:** depth is reckoned in whole feet and whole days.
   - **The second half of the same defect:** the resolution read the ground to the next whole metre, so a hole could find pay up to about 3 ft past what its venture could pay for. Harmless before money; now it would bill for feet nobody paid for.
   - **Fixed:** a rival hole finds only pay within its venture's affordable depth.
   - **Result:** no venture is billed past its money in any measured world (unpaid: $0 across 95 worlds).
2. **The decision to leave omitted the rail fare** (found in the first measurement).
   - A contractor weighed its keep while waiting against a job's worth, but not the fare it pays to leave. A real contractor would count it.
   - **Fixed:** leaving must cost less than the job forgone plus the fare out.
   - **Effect:** departures fell from 611 to 549 across 95 worlds. It was not the main driver of the behaviour in §6.1.

## 5. Measurements (paired against the frozen baselines)
### The first hour (`tools/analysis/baselines/`, m7, 240 worlds × 4 profiles)
- **F5 holds** (re-run on the final code). All 765 campaigns in which nobody struck oil are byte-identical to the frozen baseline.
- Solvency and production at three years are unchanged in every world and profile.
- **End capital against the baseline:**

| Profile | Mean change | 95% CI |
|---|---|---|
| Informed | +$322 | $159–600 |
| Disciplined | +$515 | $315–886 |
| Omniscient | +$1,112 | $741–1,466 |

  These are within a few dollars of step 2. Money between other parties barely touches the company.

### The Rush, step 2 against step 3 (`tools/analysis/step2.harness.ts`, 95 strike worlds, five years)
| Measure | Step 2 (median, p10–p90) | Step 3 (median, p10–p90) |
|---|---|---|
| Rival wells | 11 (6–31), mean 16.3 | 12 (6–38), mean 17.2 |
| Rival oil wells | 1 (0–7) | 1 (0–9) |
| First rival spud after the strike (days) | 54 (46–69) | 54 (46–69) |
| Spuds in the first year | 10 | 10 |
| Peak rivals drilling at once | 4 (2–6) | 4 (3–6) |
| Worlds with a purchaser's line | 69 | 69 |
| Company worth at five years | $31,993 | $31,993 (mean −$2; better in 5 worlds, worse in 4, the same in 86) |
| Ventures that waited for a rig | 912 | 1,137 |
| Wait (median, p90, max days) | 36.5, 54, 81 | 38, 53, 81 |
| Ventures that gave up | 0 | 0 |
| Rigs in the county at one, two and five years (median) | 4, 4, 4 | **0, 0, 0** (p90: 4, 2, 0) |
| Idle rig-days in five years (median) | 6,563 | 138 |

### Contractors (step 3)
| Measure | Value |
|---|---|
| Contractors | 432 |
| Rigs that came back | 127 |
| Departures | 549, a median of 5 a world |
| Gone broke | 7 (in 6 worlds) |
| First departure | median day 205 |
| Contracts | 1,563 by the foot, 73 by the day (96% by the foot) |
| Holes lost by the foot | 224, about the hidden 15% loss rate |
| Unpaid | $0 |
| Contractors' money at the end | median $1,391 (p10 $584, p90 $2,465) |
| Margin over all jobs | median $753 (p10 $0, p90 $2,291) |
| Losing contractors | 40 of 432 |
| Jobs a contractor | median 3, at most 23; 11 never worked |

## 6. Emergent behaviour (not necessarily defects)
1. **Slow fields do not keep idle rigs, and so a later venture waits again (legitimate; a balancing concern).**
   - In step 2 rigs accumulated and stood idle in cooled fields: 6,563 idle rig-days at the median. Now most contractors leave once the field's draw is slow.
   - **Measured at the moment of leaving** (a temporary instrumented run of 556 departures, since removed):
     - 16% left a field with no draw at all: excitement at zero after nearby dry holes.
     - The rest left with the field forming a venture about every 90 days (median), with the rig first in line. Ninety days' keep ($360) is more than a job clears (median $291 by its own record) plus the fare.
     - 52 left with a losing record, so a job's worth was zero to them.
   - **Consequence:** when a venture forms in a cooling field, it usually waits a month for sustained want, then two weeks by rail. The days with a venture waiting after the first departure were a median of 44 over the remaining years.
   - **Classification:** legitimate under the approved rules. How strong the effect is depends on estimated figures (the $4 idle cost, the $100 fare, $1,000 of arrival money) and on the Rush's excitement model (M8b), so it is a **balancing concern for review**, not something this step tunes.
2. **Waits settle just under the threshold for sending for a rig (legitimate).**
   - In the golden run, the remaining rigs keep each venture's wait at about 30 days, so no further rig is sent for. Supply limits itself rather than growing.
3. **Footage dominates, and the day rate rarely matters (legitimate).**
   - A newcomer's $1,000 covers the working cost of almost any hole, so 96% of contracts are by the foot.
   - Day work appears after a contractor has lost holes, which is the self-correcting feedback the rule intends. It is rare at these figures.
4. **A few more rival wells (+0.9 on average) and oil wells (+0.2) in some worlds (legitimate, chaotic).**
   - Shallower day-work holes and the affordable-depth fix change a few outcomes. In a handful of worlds a different well strikes, and the Rush grows from it.
   - The p90 of rival wells rose from 31 to 38. The median and the timing are unchanged.
5. **The company is untouched** (worth unchanged in 86 of 95 worlds, mean −$2). Money between other parties has not leaked into the player's economy, as intended for this step.

## 7. Invariants and tests
- **`tests/sim/settlement.test.ts`:**
  - no venture is billed past its capital, for every purse and both forms;
  - footage loses a lost hole, while day work is paid every day;
  - the terms threshold;
  - the departure rule;
  - over five years of the field golden, every day: each contractor's books balance (cash = arrival money + earned − spent); no unpaid bills; a contractor that has left holds no well; each rig's well has its contract, and each contract is on a drilling well;
  - a new contractor comes only when none that left with money could come back;
  - departures and a return happen naturally, and the one that comes back is the same contractor;
  - migration.
- **I4 extended:** books and contracts are absent from the view; a contractor's public keys gain `left`.
- **Goldens:**
  - The ten-year golden is unchanged (no strike).
  - The field golden was re-pinned on purpose, with its departures and return described in `field.test.ts`.

## 8. Not done here (held)
- The player hiring drilling (step 4), and contractors' drillers and notes.
- The player selling drilling (step 5).
- Demand before a strike, and the fixed contract lifeline (step 6).
- Ventures with persistent treasuries across wells (M14).
- Prices that move with scarcity: rates are fixed, and there is no negotiation.
