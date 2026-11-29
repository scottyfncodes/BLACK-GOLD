# The combined game-design review: what a company becomes

> **Status: open** (opened after the M10 closeout, `docs/M10-PLAN.md` §8f).
> - Documentation only. M10 is closed and M11 is on hold.
> - Every gameplay system, parameter, geology version and golden hash is frozen until this review and the Origins discussion are complete.
> - Nothing below is settled unless it is listed as decided. Every proposal here is a hypothesis.
> - **Next:** the Origins discussion (§12), before the economic model is resolved.
> - The Origins discussion is under way in `ORIGINS.md` (PROPOSED / UNDER REVIEW), with its first investigation in `investigations/contract-market.md`.

---

## 1. The central question
**What does a successful oil company look like after five years, besides having more money?**

Wealth generation and company building are not the same thing:
- A player can strike oil, make a fortune, and still be a poorly established oil company.
- A company with modest production can be strategically stronger because it owns equipment, keeps experienced crews, controls promising acreage, knows more than its rivals, and has established commercial relationships.

### The loop
| | |
|---|---|
| **Intended** (a hypothesis) | Explore → Discover → Produce → Reinvest → Establish → Expand |
| **Measured today** | Explore → Discover → Produce → Explore again |

The measured loop is right for an early-stage wildcatter. It should not necessarily remain the dominant loop for the whole game.

### Principles for the review (decided)
1. **Different problems, not fewer problems.** The aim is to change the nature of the economic pressure as the company matures, not to remove it.
   - A wildcatter worries about finding oil before running out of money.
   - An established company worries about allocating capital, managing declining assets, keeping people, maintaining equipment and deciding where to expand.
2. **The transition emerges from decisions.** Moving from speculator to industrialist should follow from the player's choices, not from artificial progression milestones.
3. **Origins and company development have different jobs.**
   - Origins determines how the player enters the industry.
   - Company development determines how the player ultimately exists within it.
4. **Evaluate the coupled systems together.** Reservoir decline, operating expenses, abandonment, transportation economics and casing recovery are judged together, never one at a time.
5. **The standing principles still hold** (`docs/DESIGN.md`):
   - truth is kept apart from knowledge;
   - failure is intelligible ("earned failure, not guaranteed success");
   - historical evidence is kept apart from gameplay calibration;
   - no recurring micromanagement.

### How each section below is organised
Each of the six forms of company capital is set out under the same headings:
- **Exists:** existing systems and measured behaviour.
- **Problems:** identified design problems.
- **Hypotheses:** proposed design hypotheses, none of them settled.

System dependencies, historical research, measurements and decisions are gathered across all six in §§8–11.

---

## 2. Producing assets

**Exists**
- **Tank size:** a strike taps a hidden tank of (160,000 bbl under caprock, 90,000 on a flank) × (0.4 + fill) (`sim/hidden/reservoir.ts`).
- **Flow and decline:**
  - A well opens at 220 + 1,600 × fill bbl a day.
  - Its flow falls *in proportion to the oil left in its tank*, which is exponential in time.
  - Wells on one tank share it, and neighbour drainage follows from that accounting.
  - Pressure drive, water encroachment and pumping are deliberately absent.
- **Measured** (`M10-PLAN.md` §0 and §8f.3):
  - Open, a median strike well halves its tank in about 99 days.
  - Purchasers' lines are taken up a median 256 days after opening. At that point about 1.6% of the oil within reach is left, and the wells could flow 29 bbl a day between them.
  - The old 150 bbl/day haul cap had masked this.
- **Operator controls:**
  - A choke with settings open, ¾, ½, ¼ and shut in.
  - Routing by line or by the teams.
  - A well is shut in automatically when hauling would cost more than the oil is worth.
- **Monthly book:** gross sales, hauling, line charges, sediment and the 1/8 royalty. **There is no per-well operating cost** (no lifting, pumper or upkeep cost).
- **No plugging:** a producing well cannot be plugged or abandoned. Casing can be pulled only from a dead hole.
- **The record:** `Producer.months` keeps the monthly sales ("the record a decline is read from"), but nothing reads it.
- **Income:** M10b raised a producer's five-year net oil income by +23.5% (passive play) and +11.4% (with offsets) over the original rule.
- **PLAYCRAFT, the producing field:**
  - Score 72.
  - After capping, a year passed in a few Skips with at most one choice.
  - Cash reached $42,237 by the first September with little to spend it on.

**Problems**
1. **Wells are temporary cash dispensers.**
   - Income comes early and large, then ends.
   - The windfall pays for perpetual exploration whether or not anything durable is built.
   - That is the passive-production and accumulated-wealth concern, accepted as the primary gameplay concern after M10.
2. **No judgement over old wells.**
   - With no operating cost and no plugging, there is no point at which a well is marginal.
   - There is no portfolio to manage, only a total.
3. **No long tail.** Historical fields had long, low "stripper" tails; the game's fields have almost none (an observation, to be researched in §9).

**Hypotheses**
- **H-P1. Steep initial decline followed by a substantially longer, low-production tail, redistributing the same recoverable oil over time** rather than adding oil to the economy.
  - The purpose is to make older wells assets worth managing, not to make wells more profitable.
  - Example: a company with twelve wells holds two producing exceptionally, four respectable, four barely covering costs and two being considered for abandonment. That is a portfolio requiring judgement.
  - **Risks:**
    - it slows the first reinvestment the wildcatter depends on;
    - it eases pressure if a tail costs nothing;
    - it lengthens neighbour drainage;
    - it touches the frozen geology version and the golden hashes.
- **H-P2. A per-well operating cost**, such as a pumper's wages and upkeep, so that a low-producing well can be marginal.
  - This is the counterpart H-P1 cannot work without. A tail with no operating cost is free income forever, and is never abandoned.
- **H-P3. Plugging and abandoning a producer as a decision.**
  - Casing is recovered through the existing salvage rules, so letting a well go is a trade, not only a loss.
  - The lease consequences are set out in §5.
- **H-P4. Pinching in and opening up as portfolio management**, not a recurring chore. It must stay standing settings, with no per-day micromanagement.

---

## 3. Equipment

**Exists**
- **One rig at most.**
  - Book value $1,500 new or $900 bought used.
  - It resells for $750, and a used replacement costs $900.
- **No wear or condition:** the rig neither wears nor ages.
- **Casing:**
  - Three sizes, plus driven pipe.
  - Salvage from a dead hole: 50% from a sealed seat, 30% from sand, 10% for driven pipe, nothing if damaged. Pulling takes days.
  - The salvage estimate uses what the crew observed; the actual recovery uses the hidden seat seals.
  - All casing figures are marked provisional.
- **Planned elsewhere:** M11 (on hold) plans a second and third rig, gated on credible opportunities exceeding one rig (`ROADMAP.md`).

**Problems**
1. **Equipment does not accumulate.** One rig, with no condition, cannot distinguish an established company from a newcomer.
2. **Casing is consumed, not managed.** Pipe is recovered only from failures, never from retired producers, because none can be retired.

**Hypotheses**
- **H-E1. Rig condition that matters.** A well-kept rig, old or new, is a real difference, as M11 already intends.
  - **Risk:** maintenance as a chore. It must stay a capital decision.
- **H-E2. A pipe stock carried between wells:** casing recovered from plugged producers (H-P3) is reused. This makes abandonment and new drilling one capital decision.
- **H-E3. More rigs (M11)**, judged against this review's answer, not ahead of it.

---

## 4. People

**Exists**
- **One driller per company.** Three candidates are offered each month, and hiring replaces the current man between wells.
- **Wages and crew:**
  - The starting man earns $3 a day; hires earn by reputation.
  - The rest of the crew costs $9 a day.
- **Hidden traits:**
  - feel, judgement, reliability and prudence, fixed for life;
  - one of four temperaments.
- **What the player sees:** a noisy public reputation and a record of outcomes.
- **Standing orders:** ask, or use judgement within a monthly budget.
- **Not built:** skill growth, retention, quitting, morale, or more than one crew.

**Problems**
1. **Experience does not accumulate.**
   - A driller is the same man after ten wells as after none, apart from what the company has learned about him.
   - Keeping a good man has no value beyond his fixed traits.

**Hypotheses**
- **H-W1. Knowledge of a man as company capital.**
  - What the company learns of its driller's true ability, through his record, is itself an asset (see §6).
  - This works within the current fixed-trait model.
- **H-W2. Experience that grows**, at least in the company's own country, for example a driller who has drilled the field's beds before.
  - **Research required:** whether that is historically defensible (§9).
- **H-W3. Retention:** good men are drawn away by rivals or by wages, so keeping them is a decision.
  - **Risk:** invented drama. It must have a historical cause and no crisis without one.

---

## 5. Acreage

**Exists**
- **The lease:**
  - Leases cover a whole survey: 1/8 royalty, a 365-day term, a bonus and a delay rental.
  - The owner may refuse a lower offer.
- **The asking price** rises near hills, near Beaumont, near strikes, and within a purchaser's reach (×1.5).
- **At term end:** a lease is held by drilling or production; otherwise it is renewed if the delay rental is paid, or it lapses.
- **Release:** a lease can be released, but nothing is refunded. Leases cannot be sold or assigned.
- **Rivals** lease on the same terms.
- **Measured** (§8f.1): speculative leasing near a line is legitimate, high-variance gameplay. 34 of 42 attempts lost money, and the outcome is never risk-free.

**Problems**
1. **Acreage is a cost, not a holding.** It pays only by drilling, never by holding, trading or proving it up.
2. **There is no position to hold.** With fields draining in about a year, "held by production" holds land only briefly.

**Hypotheses**
- **H-A1. Held by production as the coupling.**
  - A long tail (H-P1) holds leases cheaply for years. Old wells then also hold acreage, which is historically true.
  - This turns the tail into a strategic asset, not an income one.
  - **Risk:** land locked up by marginal wells. The operating cost of H-P2 is what keeps that a choice.
- **H-A2. Assignment, farm-outs or sale of leases.**
  - **Research required** (§9).
  - **Risk:** a risk-free trading loop. It must be tested like the §8f.1 speculation.
- **H-A3. Drilling obligations or offset clauses.** Research required.

---

## 6. Knowledge (particular attention)

BLACK GOLD separates geological truth from company knowledge, and this could become one of its defining characteristics. **An experienced oil company should not simply have more resources than a newcomer. It should be better informed.**

**Exists**
- **What the company gathers:**
  - surface signs and walked ground;
  - hearsay well records and opinions;
  - samples and readings;
  - its own hole's account: rock, salt, shows, gypsum, sheen, sand and cost, each marked proved, suggests or unknown;
  - public news of spuds, strikes, gas, dry holes, shipments and lines;
  - the lie of the first water sand, built from its own logs and the logs it has been told (`sim/knowledge`).
- **The seal:** truth is sealed by lint (`sim/hidden` and `sim/geology/truth` are barred from knowledge, rivals, UI, render and content).
- **Shared with the market:** the lease panel prices land by the same public facts the owner sees.
- **Gaps:**
  - The company's own production history is recorded but not read as evidence.
  - There is one county, and nothing carries across fields.

**Problems**
1. **What the company learns is not an asset.**
   - Evidence accumulates, but past five years a veteran and a newcomer on the same ground are informed by nearly the same public facts.
   - The veteran's main advantage is cash.
2. **Production teaches nothing.** A well's decline is the best evidence there is about the pool it draws on, its size and its neighbours, and the game does not use it.

**Hypotheses**
- **H-K1. Production history as evidence.**
  - A producing well's months are read, as knowledge and never truth, into an estimate of its pool:
    - how much is left;
    - whether a neighbour is drawing on it;
    - whether an offset is worth drilling.
  - Old wells then pay in information as well as oil.
  - This couples directly to H-P1: a long tail is a long record.
- **H-K2. Private logs as an advantage over the public.**
  - The company's own logs, beds and readings are worth more than the news the market prices land by.
  - An experienced company sees value the asking price does not reflect, and has an edge in acreage (§5).
  - **Research required:** how much drillers' logs were kept private, and the practice of scouting (§9).
- **H-K3. Knowing one's people and equipment** (H-W1): the company's knowledge of its driller's and rig's true quality, learned from the record.
- **H-K4. Knowledge that outlives a field.** What carries to new country, such as the lie of the beds, the habits of a formation, or a driller's experience, depends on Origins and on whether there is more than one county.
- **Constraint on all four:** the seal stays.
  - Knowledge is derived only from what the company observed or was told, and never reveals hidden information.
  - An estimate can be wrong, and the player must be able to see why.

---

## 7. Commercial standing

**Exists**
- **Credit:**
  - The credit limit is 0.2 × the rig's book value plus 0.75 × half a year of the producers' net oil, at their latest daily output.
  - Interest is 10% a year.
  - Two unpaid months mean foreclosure.
- **Purchasers' lines:**
  - Laid for the purchaser's own reasons, at documented terms (tariff, loading, storage, sediment).
  - Taken up when runs no longer pay the line's keep.
  - Running oil to a line is dominant wherever one is available (accepted).
- **Contract work:** 30 days for $400, offered only when the company is short of money.
- **Not built:** company reputation, standing with purchasers, or term contracts. Purchaser-specific prices and contracts are deferred until a broader market system warrants them.

**Problems**
1. **Standing is cash flow, not history.**
   - The bank counts only today's output.
   - A company with years of steady deliveries is treated the same as one with a fresh gusher.

**Hypotheses**
- **H-C1. Credit that reads a record.**
  - Credit is extended against the company's production history and proven acreage, not only today's flow.
  - Couples to H-P1 and H-K1.
  - **Research required:** how 1890s banks lent against oil property.
- **H-C2. Relationships with purchasers**, deferred with the market system. The interface is recorded here, not designed.
- **H-C3. Reputation, kept tied to evidence.**
  - Owners, drillers and the bank respond to the company's public record.
  - **Risk:** an abstract score. It must stay made of facts.

---

## 8. System dependencies
The coupled systems, to be evaluated together (principle 4). Each row is a dependency, not a proposal.

| If this changes… | …it changes these |
|---|---|
| **Decline shape** (H-P1) | Neighbour drainage duration; lines' lives and take-up (§8f.3); the credit limit (it reads daily output); holding by production; the value of production history as evidence; the first reinvestment's timing; the geology version and golden hashes; saves with live taps |
| **Operating cost** (H-P2) | When a tail well is marginal; the auto shut-in rule; held-by-production land; the passive-income measurement; the contract-recovery threshold |
| **Plugging** (H-P3) | Casing salvage and pipe stock (H-E2); lease holding; neighbour drainage (a plugged well stops drawing) |
| **Transportation** (M10, frozen) | Tail wells below a line's upkeep lose the line and fall back to the teams, where the fixed 10.9¢ haul charge weighs most on small wells. The tail's economics depend on this |
| **Casing recovery** | Abandonment's payoff, the pipe cost of new wells, and equipment as capital |
| **Knowledge from production** (H-K1) | The lease market (private advantage); offset decisions in a Rush; the credit record (H-C1). It must respect the lint seal |
| **Rigs (M11)** | Whether opportunities exceed one rig. That depends on acreage held and knowledge, not only cash |
| **Origins** | The starting capital, backing and knowledge; what recovery means; whether barren country can be left. Every hypothesis above is weighed against the entry Origins sets |

---

## 9. Historical research requirements
Each finding is to be rated as in `M10-PLAN.md` §5 and kept separate from calibration. None of these blocks discussion.

1. **Production decline in shallow Gulf Coast and contemporary fields** (Corsicana from 1896, Lima-Indiana, Appalachian):
   - flush decline versus settled production;
   - how long wells pumped, and at what rates.
2. **Operating costs of a producing well:** pumpers' wages, pumping equipment, upkeep and fuel, per well and per lease.
3. **Plugging and abandonment:** practice, cost, casing recovery from old producers, and any Texas plugging requirement of the period. Its existence and date need verifying.
4. **Lease practice, 1890–1901:** assignment and sale; farm-outs; drilling obligations and offset clauses; "held by production" in the period's lease forms.
5. **Drillers' careers:** whether skill and local experience were valued and paid for, and how crews were kept or lost.
6. **Information:** privacy of logs ("tight" holes), scouting, and what operators knew that the public did not.
7. **Credit:** how banks and backers lent against producing property and records.

---

## 10. Questions requiring future measurement
Measurements are not run during the review; they are listed so each hypothesis has a test before approval.

1. Under a redistributed decline with the same recoverable oil, how do the first reinvestment's timing, five-year income and the passive-income gap change?
2. With an operating cost, how many wells in a mature portfolio are marginal, and does abandonment become a real decision in matched worlds, both ways?
3. Does production-history evidence change offset and leasing decisions, and is it ever wrong in an intelligible way?
4. Does any new holding (pipe stock, assignable leases, credit from records) create a repeatable risk-free loop? Test each as §8f.1 was tested.
5. Does the mature company's pressure change in kind, without disappearing, in five-year play? Judge it by PLAYCRAFT on a producing company, not by cash alone.
6. How often do opportunities exceed one rig once acreage and knowledge accumulate (M11's gate)?

---

## 11. Decisions

### Decided in this review
- The six forms of company capital organise the review.
- Knowledge is a particular focus, and the truth/knowledge seal stays.
- The coupled systems are evaluated together.
- The objective is different pressure, not less pressure.
- Origins is discussed before the economic model is resolved.
- A longer production tail is a design hypothesis, not an approved change.

### Carried in from the M10 closeout (`M10-PLAN.md` §8f.5)
- **Land speculation:** legitimate gameplay, not an exploit.
- **Pipeline visibility:** resolved.
- **Map label overlap:** the minor overlap is deferred.
- **Purchaser abandonment parameters:** unchanged.
- **Reservoir depletion and the lack of long production tails:** carried into this review (§2).

### Awaiting approval (none to be decided before Origins)
1. Whether the long-tail hypothesis (H-P1, with H-P2) goes forward to measurement.
2. Which knowledge hypotheses (H-K1 to H-K4) go forward, and in what order.
3. Whether acreage becomes a holding (H-A1 to H-A3), and which mechanisms are researched first.
4. Whether equipment and people accumulate (H-E1, H-E2, H-W1 to H-W3), and how that reshapes M11.
5. Whether commercial standing reads a record (H-C1, H-C3).
6. The research priorities in §9.
7. How M11 is rescoped in light of this review.

---

## 12. Next: Origins
Origins decides how a player enters the industry, which may materially change how progression through it is designed. Before the economic model is resolved, these are the questions this review hands to Origins:
- What does each entry bring?
  - capital, backing (a lone purse or a syndicate's share), equipment, people, knowledge and standing, and in what proportions;
  - whether an entry can begin with one of the six forms of capital already in hand, such as a driller turned operator who brings knowledge and a rig but little money.
- What does a backer expect?
  - whether a syndicate's expectations differ (dividends, growth or proving acreage), so that wealth and company building diverge by design;
  - what recovery means for each entry (§8b.2 of `M10-PLAN.md`).
- How does each entry meet barren country (§8b.3)?
- How does each entry meet the first hour's rhythm (§8b.1)?
- Starting capital: $4,000 remains a candidate.
