# Origins: a framework

> **Status: PROPOSED / UNDER REVIEW.**
> - The framework is directionally accepted for documentation and further investigation only. No implementation is authorised.
> - Origins, scenarios, mechanics and rules here are candidates, not approved designs.
> - Every gameplay system, parameter, geology version and golden hash stays frozen (`COMBINED-REVIEW.md`).
> - **Foundation:** `COMBINED-REVIEW.md`, the six forms of company capital.
> - **First investigation:** `investigations/contract-market.md`.

**Guiding principle (review direction):** BLACK GOLD should simulate the emergence of an industry, not merely the growth of an oil company.

---

## 1. What an origin is
An origin is a **starting economic position**, not a character class, a difficulty setting or an exclusive gameplay system.
- It sets the company's initial holdings across the six forms of company capital: producing assets, equipment, people, acreage, knowledge and commercial standing.
- It sets who owns what, including the founder's stake (§4).
- From the first day, the shared simulation takes over. Companies may converge, diversify or remain specialised through the player's decisions.
- The company is the protagonist. The founder's personal history explains its starting circumstances.
- Origins explain where a company came from, not what it can become.

### Origins and scenarios
| | Defines |
|---|---|
| **Origin** | Who the company is and what it holds |
| **Scenario** | When and under what circumstances it enters the industry: the year, the county, and which markets already exist |

Origins need not be equally viable in every scenario. Historical circumstances decide their viability. Origins need not be equally easy or profitable.

---

## 2. Rules (1–4 proposed; 5–6 adopted)
1. **No geological privilege.** Origins do not alter geological truth or secretly improve discovery probabilities.
2. **The same laws for every asset.** Every starting advantage remains subject to the same economic and physical laws as assets acquired during play. There are no:
   - permanent origin-specific modifiers;
   - privileged geological information;
   - hidden protections;
   - exclusive capabilities another company could not eventually acquire.
3. **One shared economic simulation.** Contracting, speculation, financing and landholding are economic activities available to any company, not systems exclusive to an origin.
4. **A different first hour.** Each origin must create a meaningfully different first-hour decision space, not the same decisions with different numbers.
5. **Markets exist independently of the player.** *(Adopted as a foundational rule; §7.)* Economic opportunities arise from counterparties' needs, resources and incentives, not from the player's need for assistance.
6. **Economic participants operate with finite resources, capacity and obligations.** *(Adopted as a foundational rule; §7.)* Before full rival-company simulation (M14), counterparties are economically constrained: finite capital, equipment, capacity and obligations, conserved where they flow.
   - The aim is to replace abstractions with economics, not with more elaborate abstractions.
   - Assessed in `investigations/contract-market.md` §3.

---

## 3. Candidate origins
Each has its first question: the decision its first hour turns on.

### The Driller: "Who needs a well drilled?" (the measured control)
- **Holds:**
  - the means of production: a rig, tools and crew;
  - practical knowledge of drilling, not of where oil lies;
  - industry relationships;
  - limited financial capital.
- **Today's start is this origin.** It opens with $1,500 in cash, a cable-tool rig it owns (booked at $1,500), one driller, no leases and only public knowledge (`src/sim/systems/rig.ts:1328-1329`).
  - Every current measurement belongs to it, and is preserved as the frozen baseline.
- **Contracting is a legitimate business**, not merely a recovery mechanic or a stepping stone.
  - Nothing pushes a contractor towards operating artificially. The incentive to operate must emerge from the economic difference between selling drilling services and owning production.
  - Contracting must not become a guaranteed safe loop. Its risks emerge from the simulation, never from arbitrary penalties.
- **The founder's skill (Rule 2):** the founder is a roster driller with a long public record. His ability is better *known*, not better. Any company could hire such a man.
- **Historical standing:**
  - Water-well contractors became oil contractors. American Well & Prospecting was organised in Kansas in 1890 as water-well drillers and struck oil at Corsicana in 1894.
  - Gladys City's 1893 hole at Spindletop was drilled by Walter B. Sharp, a Dallas water-well contractor (`research/economics-1885-1905.md` §8).

### The Wildcatter: "Where should I risk my capital?"
- **Holds:**
  - the decision;
  - some money;
  - no established operation;
  - no rig (it hires one, through the market).
- **The distinction is agency:** it owns the decision and bears the consequences.
- **No predetermined geological hunch.** The player develops their own conviction from public evidence, and commits by taking leases.
- **Barren country:** with no immovable asset, it can leave cheaply. With no income before a strike, it is the most exposed to barren country.

### The Syndicate: "What can I justify spending?"
- **Holds:** pooled capital, under economic obligations.
- **The obligations are primarily about capital, not about approving each expense:**
  - capital calls;
  - investor confidence, read from public results;
  - ownership and dilution;
  - profit participation.

  There are no per-action approvals and no scripted demands.
- **The distinction is agency:** it manages other people's capital.
  - Wealth and company building can diverge by design: investors may want dividends and an early sale, while the company needs reinvestment.
- **Historical standing:** the Gladys City Oil, Gas & Manufacturing Co. was incorporated in 1892. It made three shallow attempts from 1893, all unsuccessful (`research/economics-1885-1905.md` §0, VERIFIED via the *Handbook of Texas*). Most investors then refused more money (popular secondary sources, §8; medium confidence). Its capitalisation is **not found** (`research/economics-1885-1905.md` §9).

### The Landowner: "What is my land worth?" (deferred as an origin)
- **Deferred** until a historically appropriate scenario exists.
  - In 1890 Jefferson County, there is little evidence of lease demand before a discovery.
  - The landowners' windfalls came in and after 1901.
  - In 1890 its first hour collapses into a Wildcatter's with free land.
- **Land ownership is investigated independently, as a shared mechanic:** buying, holding and selling land, with its carrying costs. It must not create the risk-free appreciation loop that the M10 closeout ruled out (`M10-PLAN.md` §8f.1).
- **Not introduced solely to justify this origin:** rivals leasing from the player.

### Deferred hypotheses (preserved)
- **The Successor:** deferred as an origin.
  - The failed-venture concept is kept for a historically appropriate scenario, for example a Gladys City-like company after its dry holes: leases, an idle rig, dry-hole logs and debts.
- **Records generated by the engine for predecessors:**
  - These are hypothetical: the engine itself would drill the predecessor's wells, so their logs are genuine evidence under the same truth/knowledge seal.
  - Candidate uses: abandoned leases, distressed acquisitions and secondhand drilling records.
  - Feasibility is unproven: it would mean running the engine before the campaign starts.

---

## 4. Company wealth, founder wealth and founder ownership
These are three different things, and an origin may set each differently.

| | What it is | Where it shows |
|---|---|---|
| **Company wealth** | What the company holds: cash, equipment, land and producing wells, less what it owes | The company's books |
| **Founder wealth** | What the founder holds outside the company | Not modelled today |
| **Founder ownership** | The share of the company the founder owns, as against investors and partners | Not modelled today. The ledger records only "Capital paid in" to equity |

- A Syndicate's company may be rich while its founder owns little of it.
- A Driller may own all of a poor company.
- A strike may make the company wealthy and dilute the founder.

Whether founder wealth needs modelling at all, or whether ownership alone is enough, is an open question (§6).

---

## 5. Scenarios (candidates; not designed)
| Scenario | Circumstances | Origins it may suit |
|---|---|---|
| **1890, Jefferson County (current)** | No Texas oil field yet; the Rush comes only after a strike | Driller (control), Wildcatter, Syndicate |
| **A failed venture (the mid-1890s)** | A syndicate's dry holes, its leases and debts | A successor to a failure; secondhand records |
| **The flush era (1901 and after)** | Lease demand, a land market, purchasers | Landowner; producing-property acquisitions |

Whether a scenario may change the start year, the frozen geology or the county is a structural question for later.

---

## 6. Open questions
1. Is founder wealth separate from ownership needed, or is ownership enough?
2. Does the Syndicate's ownership mechanic also serve contracts in which a contractor drills for a share of the oil (farm-outs) and a Wildcatter's promotion? That would be one shared "interests" mechanic.
3. How many scenarios does BLACK GOLD need, and may they change the start year?
4. ~~Rules 5 and 6: adopt, revise or reject.~~ Adopted (§7).

---

## 7. Decisions recorded (contract-market review)
These are approved as design decisions. Implementation is **not** authorised: each build step is approved separately (`investigations/contract-market-plan.md`).

1. **Rival ventures must hire finite drilling capacity.** This is a foundational simulation correction, not a mechanic exclusive to the Driller.
2. **Contractors may act commercially on information legitimately observed during their operations.**
   - Hidden geological truth, direct operational observations and public information are kept distinct.
   - Confidentiality agreements and their enforcement are deferred until further historical investigation.
3. **The minimum contract market supports footage and day contracts only.** Drilling for ownership shares is deferred until the ownership mechanic exists.
4. **Both candidate rules are adopted as foundational rules (Rules 5 and 6):**
   - markets exist independently of the player;
   - economic participants operate with finite resources, capacity and obligations.

### Round 2 (recorded; detail in `investigations/contract-market-plan.md` §7)
5. **The build sequence:**
   1. boundary hygiene;
   2. finite NPC contractors and rigs;
   3. client capital and settlement;
   4. the company hires drilling;
   5. the company sells drilling;
   6. historically grounded demand before a strike, with conditional retirement of the fixed contract work.

   Only step 1 is approved for implementation. Each later step is reviewed on its own.
6. **The fixed contract lifeline is retained** until historically grounded demand before a strike is functional. If the evidence is insufficient, it stays, temporarily.
7. **NPC contractors keep private notes** of what they observe on the wells they drill, the player's included.
   - Access to information is symmetric; reasoning fidelity need not be.
   - No contractor gains a sealed outcome, or knowledge beyond what it could observe.
8. **Business identities emerge from decisions.** Wildcatter, drilling contractor and integrated oil company are viable business identities that emerge through economic decisions, not explicit character classes.

### Round 3 (29 Nov 2026; detail in `investigations/step5-plan.md` §10 and `investigations/player-experience-audit.md`)
9. **First oil is the inciting incident of a campaign, not its climax.**
   - BLACK GOLD is about building an oil company, and living through the transformation of the county and the industry.
   - Spindletop (1901) is a potential major campaign milestone.
10. **Contract drilling should become a legitimate standalone business strategy,** not merely a way to finance the company's own wells.
11. **Historical design distinguishes:**
    - anchored physical realities;
    - historically timed external developments;
    - emergent human outcomes.

    The anchored mix is adopted for Spindletop as a principle (Big Hill a giant dome under quicksand; rotary drilling arriving c. 1900–01 for anyone to adopt; the great strike open to the player, a rival or the Lucas venture). **Not yet implemented.**
12. **Progression runs from hands-on driller to oil company operator.** Delegation should eventually reduce repetitive manual work, not multiply the holes a player must manage.
13. **The simulation roadmap and player-experience development are separate but coordinated tracks.**

### Design guardrails (recorded)
- Equal economic constraints do not require equal simulation fidelity between the player and NPC participants.
- The Driller origin must not become a guaranteed-profit loop, or a financially safer tutorial for the Operator path.
- Economic opportunities must emerge from world conditions, not from the player's financial distress.
- Historical uncertainty must stay explicitly documented, never silently resolved through invented mechanics.
- Origins establish starting circumstances, not permanent character classes.
- Career transitions emerge naturally through capital, assets, knowledge, relationships and opportunity.

---

## 8. Sources
Historical claims are rated in `research/economics-1885-1905.md`, as in `M10-PLAN.md` §5. These are additional secondary sources from the Origins discussion:
- [Texas Historical Commission: American Well & Prospecting Co.](https://atlas.thc.texas.gov/Details/5349008728)
- [AOGHS: Prophet of Spindletop](https://aoghs.org/states/prophet-of-spindletop)
- [Legends of America: Gladys City](https://www.legendsofamerica.com/tx-spindletop/)
- [American Heritage: Gusher at Spindletop](https://www.americanheritage.com/gusher-spindletop)
- [Handbook of Texas (archived): Spindletop oilfield](https://webarchive.library.unt.edu/web/20141113221107/http://www.tshaonline.org/handbook/online/articles/dos03)
