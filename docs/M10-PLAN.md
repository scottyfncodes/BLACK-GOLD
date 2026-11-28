# M10, Oil Above Ground, and M10.0, the First Hour: plans and Stage 1 findings

> **Status: Stage 1 (research and modelling) complete, for review.** Nothing player-facing is implemented. Starting capital, origins, M10a and M10b all wait on the review of §6.
> Wildcatter → Producer → Industrialist → Oil Baron. First oil should begin a new loop, not end the old one.

---

## Decisions recorded (from the M10 review)

| Question | Decision | Where it applies |
|---|---|---|
| Existing saves with producers | **Grandfathered standing teamster contracts**, with a natural transition into the new economy and *no* second permanent simulation | §3.3 defines the transition and "unchanged" |
| Choking | **Approved:** adjustable, per well | §3.1 |
| Competitors | **Pinch production to the hauling they get** in M10. Competitor-owned storage is deferred; their behaviour must still respond to the economy | §3.1 |
| Fire | **Approved:** provisional, exposure-based | §3.1, §6.4 |
| Pipeline cost | **No wait** for an exact 1890s figure: defensible provisional ranges and sensitivity analysis | §5, §6.3 |
| Origins | **Independent and Syndicate approved for modelling only.** Implementation and the third origin are deferred | §2.3, §6.6 |

Standing guardrails:
- Era I geology, discovery rates and the geological regressions are preserved **without modification** (§3.3).
- No artificial balancing of pits, tanks and pipelines toward predetermined win rates (§3.4).
- The map is the primary channel for field development and its bottlenecks; reports support it (§3.2).

---

## 0. Where the economy stands (inspected, not assumed)

- **Every producing well is held to the wagons.**
  - A well's opening flow is 220 + 1,600 × the dome's fill: at least **540 bbl a day** for any charged trap.
  - The teamsters carry **150 bbl a day per well** at a flat **20¢** (`company/production.ts`), wherever the well is.
- **That cap is what makes wells last.**
  - At the cap, a median strike tank (about 104,000 bbl) takes about **690 days** to drain.
  - Open, the same well halves its tank in about **99 days** (p10 55, p90 117).
  - Any M10 that lifts the cap front-loads production into months. This turns out to shape every Stage 1 finding (§6.2).
- **Revenue is one line.** Production, transport and realised revenue are one number.
- **Distance does not matter yet.**
- **Other operators' oil** (the Rush) is drawn from the same tanks but shares no road or wagon with the company's.
- **Starting purse:** $1,500 plus a used rig.
- **The first hour** (M7 harness, geology version 3): production within three years in **17%** of disciplined campaigns and **12%** of informed ones.

---

## 1. Shared dependencies, and how the two pieces of work fit

| Shared dependency | Used by M10 | Used by M10.0 | How it is handled |
|---|---|---|---|
| **One table of period economics** | Hauling, storage and pipeline costs | Starting capital, well costs, backers' terms | **`src/content/economy1890.ts` (built in Stage 1):** 44 figures, each classified (§5). The M10 model reads it; nothing in the model hard-codes a figure. The game does not read it yet. |
| **Matched-world harnesses** | `m10-extract` + `m10-model` (offline replay of the game's own fields) | The M7 harness with starting-capital and syndicate switches | Same seeds, paired comparisons |
| **Save schema 10** | The field's infrastructure | The origin, if approved | **One** migration, designed with room for both |
| **The plate at field scale** | Wells, pits, tanks, roads, lines | Rise status and readings drawn instead of told | One drawing vocabulary (ART-DIRECTION §1–2) |

**Sequence:**
1. **Stage 1 (this document; done):**
   - research;
   - the shared economics table;
   - matched-world modelling;
   - the mobile audit.
2. **Review** of §6, and a decision on the questions in §7.
3. **M10a,** then **M10b,** as re-scoped by that review.
4. **Origins** and any starting-capital change, as their own milestone, if approved.

---

## 2. M10.0, the first hour

### 2.1 Questions and method
| Question | Method | Result |
|---|---|---|
| What did a Gulf Coast wildcatter or syndicate have? | Sources (§8) | §6.6 |
| $1,500 / $2,500 / $4,000 / $6,000 | The M7 harness, `START_CASH` switch, 240 worlds × informed and disciplined | §6.5 |
| Independent vs syndicate | The M7 harness, `SYNDICATE` share and `SYN_DEADLINE` | §6.6 |
| The first hour beyond solvency | The harness's new `firstHour` record; its limits stated | §6.5 |
| Mobile readability | PIXELCRAFT, iPhone 13/17; words per screen | §6.7 |

### 2.2 Historical assumptions
- **Lucas, not a syndicate, drilled Spindletop's first holes.** He drilled to 575 ft before his money ran out. Guffey and Galey's backing (a Mellon loan reported near $400,000, single source) brought the Hamills and the 1901 well. *Documented* except the loan size.
- **Gladys City Oil, Gas and Manufacturing Company** was formed in August 1892 by Higgins with Beaumont backers. Its capitalisation is **not found**.
- **No commercial production in Jefferson County in 1890.** The third origin (a producing interest) stays deferred.
- **Neither $1,500 nor $4,000 is sourced.** Both are classified *calibrated* in the table.

### 2.3 Origins, as ownership and obligation (modelling only; implementation deferred)
- **The independent:**
  - his own purse;
  - 100% of what he finds;
  - failure is the end of him.
- **The syndicate's man:**
  - more capital from Beaumont backers;
  - in return, a share of every month's gain, for good;
  - a well must be producing by a deadline, or the backers call in what is left.
- **Modelled as:** $4,000 with a 50% share and a 180-day deadline. Both are *estimated*; no period terms have been found.

---

## 3. M10, oil above ground: plan (subject to the re-scoping in §6.8)

### 3.1 The model (simulation)
**A field** is the company's producing wells near each other and everything that serves them. All of it is public, drawn on the map, and on the books.

1. **Wells and choking (approved).**
   - Each well produces up to its potential, or less if the company pinches it in.
   - A pinched well keeps its oil in the ground, where a neighbour can draw it: the rule of capture, as a choice.
2. **Hauling, field-wide.**
   - Teams and wagons are shared by every operator.
   - Capacity is teams × trips a day × barrels a wagon, and trips fall with road distance.
   - The price per barrel-mile rises when demand outruns the teams.
   - Teams come and go toward what the field needs, with a lag.
3. **Competitors (decided).**
   - The Rush pinches to the hauling it gets, so its draw on shared tanks responds to the market.
   - No competitor storage in M10.
   - To keep their behaviour economically responsive within that limit, their drilling should respond to the realised price at the well, not only the railhead price. Today the Rush's drilling is exogenous (§6.9).
4. **Earthen pits:**
   - cheap and large;
   - lose 8–10% in the first year, then 3–5% a year;
   - fire is an exposure hazard on open oil.
5. **Tanks:**
   - wooden ones are small;
   - iron ones are large capital, lose little and burn rarely.
6. **The pipeline:**
   - capital by the mile, with a capacity and a construction time;
   - a running cost far below the wagons'.
7. **Revenue, made distinct:** produced, stored, hauled or piped, lost by cause, and sold.
8. **Prices:**
   - The annual historical series stays the default.
   - Seeded price uncertainty is an **option**, bounded and centred on history (§6.4).

Nothing is scripted: no crisis without a physical cause, and no unlocks.

### 3.2 The view: the map leads
The map is how the player sees the field develop and where it is stuck. Reports give the detail behind it.

| What the player must see | Drawn on the map | Supporting detail (one tap) |
|---|---|---|
| What each well can make, and what it makes | The well's mark sized by potential; a pinch mark (a valve tick) and the part held back shown as an open ring | Rate today, potential, water |
| That hauling is the bottleneck | Wagons drawn on the road in use, their number in proportion to teams at work; a queue of barrels at the well when teams are short; the road drawn heavier with traffic | Teams, trips, the price per barrel-mile today |
| Where the oil waits | Pits as hatched earthworks and tanks as circles, each with its fill drawn as a level | Held, lost this month by cause, the fire exposure |
| The way to market | The railhead; the pipeline as a double line, under construction as a dashed one | Capacity, running cost |
| Neighbours on the same pool | The Rush's wells in their own ink, on the company's tank's outline | Shared draw this month |
| Money | Not on the map | The field index in the margin: realised price at the well, the cost of a barrel to market |

- Interrupts come only from physical events: a fire, a full pit, teams leaving.
- **Verbs:**
  - pinch or open a well;
  - contract teams;
  - dig a pit;
  - raise a tank;
  - lay a line.

  Settings stand until changed, so there is no maintenance clicking.

### 3.3 Compatibility, the grandfathered transition, and geology

**Geology (non-negotiable):**
- No change to `sim/geology`, `sim/hidden/reservoir.ts`'s tank volumes or flows, discovery rates, `GEOLOGY_VERSION`, or the geological regressions.
- `GOLDEN_TEN_YEAR_HASH` must stay `14a234272fcdfa` (the ten-year run has no strike), and so must the v2 compatibility pin.

**Before first production nothing changes:** the M7 harness must reproduce every campaign without a strike bit for bit.

**Grandfathered saves (decided), defined precisely:**
1. **On loading** a schema-9 save with producers, the migration writes **one standing teamster contract** into the new economy's own state:
   - the old terms: 150 bbl a day per well, a flat 20¢, no storage;
   - a term ending **twelve months after the load date**, or earlier at the player's word.
2. **While the contract stands:**
   - The new hauling system serves those wells *through the contract*. It is the same code path the new economy uses, with the contract's terms in place of the market's.
   - There is no "old economy" branch. A contract is an ordinary object that new games can also have: a contract at a fixed price and volume is historically real.
3. **"Unchanged behaviour" means:** if the player issues no M10 command, then for every day the contract stands, each of the following equals what the M9b build produces from the same save, to the barrel and to the cent:
   - each well's daily sold barrels and cumulative barrels;
   - each tank's draw;
   - the month's hauling cost and revenue;
   - the company's cash;
   - the Rush's draw on shared tanks.

   A test loads saves recorded by the M9b build, plays a contract year in both builds, and compares the producers' books and the field state hash.
4. **The contract ends naturally** at its term, or when the player opens the market (choking, a pit, a team contract, a line).
   - Before it ends, the field plate shows the contract and its end date, and what the market would charge today.
   - Measured on matched worlds (§6.2): after a one-year contract, the market beats keeping the old terms in **154 of 190** cases (mean +$2,024, p10 −$246).
   - The losers are fields far from the railroad, where distance pricing costs more than the flat 20¢. That is history, not a penalty.
5. **Afterwards** there is one economy, and the contract object remains only as a type of contract.

**Golden runs:**
- `GOLDEN_FIELD_HASH` is re-pinned on purpose, with a strip-probe showing the change is confined to post-strike hauling.
- Determinism under slicing and save/load mid-month extends to stored oil, pits and contracts.

### 3.4 How M10 is judged (revised: no predetermined win rates)
Pits, tanks and pipelines are complementary investments, not rival "builds". They are tested as investments, never tuned toward a share of worlds won.

1. **Sequences, combinations and diminishing returns.** For example: pit → pipeline vs pipeline → pit; one, two and four pits; one and two tanks; pit + tank + pipeline. Each is reported with mean, median, p10, p90, and paired difference from passive.
2. **Situational advantage.** The value of each investment must depend measurably on what the player can see: distance to the railroad, the field's potential, neighbours on the pool, the season, the teams.
   - The report shows where each pays and where it does not.
   - It is a finding either way, not a target.
3. **Passive stays viable** (solvent with a strike). Its year-five capital is reported against the current rule's.
4. **Real hazards, honestly.** Losses and fires occur only where oil is held, and their rates are reported against the historical figures.
5. **The books reconcile** to the barrel (a test).
6. **Few clicks:** commands per in-game year after set-up, measured.
7. **Visual:** every work is drawn; PIXELCRAFT at iPhone 13 and 17 shows no new failures; load under 2 s; bundle within budget.
8. **Every figure** comes from `economy1890.ts` with its standing.

---

## 4. Price predictability and hindsight

**History:**
- The game uses the EIA annual series. It is a national figure; no Gulf Coast series exists before 1901.
- Within a year, posted prices moved by Standard's notice: 53½¢ to 78⅜¢ during 1892 (Tarbell), and Lima from 15¢ to 60¢ in 1895.
- A producer could not know next year's price.
- A player with the history books can: 1892–1895 rose 51¢ → 60¢ → 72¢ → $1.09.

**The hindsight exploit (measured, §6.4):** holding stored oil for the years the history books say rose gains **+$125** on average over five years. It is riskless (better in 122 worlds, worse in 3), but tiny (0.3% of value).
- The reason: the company's tanks are mostly drained by the time the good years come (§0).
- On fields that last longer (Era II), it would grow.

**Seeded uncertainty (an option, not the default):**
- Each year's price is history × exp(σz), with z a deterministic normal clipped at ±2, from the world's own keyed stream.
- At σ = 0.3, a speculator who sees the world's real prices one year ahead loses on average (−$722; better in 97, worse in 51), because holding oil burns and seeps.
- Hindsight from the history books still gains (+$138), because uncertainty is centred on history.
- **Recommendation:** keep history as the default. Offer σ 0.15–0.3 as a campaign option ("uncertain markets") once storage exists. Revisit σ as the default only if Era II fields make hindsight material.

---

## 5. The shared economics table (`src/content/economy1890.ts`)

Every figure carries its value, unit, sensitivity range, **standing**, confidence, source and use.

| Standing | Count | Examples |
|---|---|---|
| **Documented** (a period source states it) | 13 | royalty ⅛; annual prices; Texas wagon freight 20¢ a ton-mile; pit sizes and losses (Barrett); tank sizes (PHMSA); a gathering tariff of 15–20¢ (1893) |
| **Derived** (worked from documented figures) | 2 | a barrel with its barrel, 0.185 tons; wagon freight 3.7¢ a barrel-mile |
| **Estimated** (judgement, no source found) | 22 | the used rig; wages; casing; teams in a new field; pit and tank costs; pipeline $/mile; fire rates; the syndicate's terms; the teams ceiling; wet roads |
| **Gameplay-calibrated** (chosen against measured play) | 7 | the starting cash; lease prices; the flat 20¢ haul; the 150 bbl cap; the oil advance; the teams' price elasticity |

**Not found despite searching:**
- tank and pit prices;
- 1890s Texas wages;
- any fire frequency;
- an 1890s per-mile cost for a small field line;
- 1890s Gulf Coast teaming rates;
- the capitalisation of Gladys City or of any Beaumont syndicate.

---

## 6. Stage 1 findings

### 6.1 Method and validation
- **Fields:** 95 strike worlds from the game as it is (the first well sited from truth, as scaffolding, as in M8 and M9). Each was played five years twice: passive, and with offsets by M8's rule. The extraction recorded:
  - every tank;
  - every tap (company and Rush) with its day, flow and water cut;
  - distance to the railroad: median **1.9 miles**, p10 0.5, p90 4.3.
- **Model:** a daily replay of those fields under the proposed rules, with every parameter from the table. It ran 14 strategies, 31 variants and 190 field-plans each.
- **Validation:** replaying the current rule reproduces the game's own five-year sales, with a median ratio of **1.007** (p10 1.001, p90 1.037).
- **Limits** (stated, not hidden):
  - Wells and their timing are the game's, so the Rush's drilling does not respond to M10's prices.
  - There is no reinvestment: earlier cash does not buy earlier offsets.
  - There is no borrowing.
  - The horizon is five years.

### 6.2 Base case: documented wagon freight (3.7¢ a barrel-mile)

Five-year cash plus stock. Differences are paired against "teams only, pinch to them".

| Strategy (passive plan) | Mean | p10 | Median | p90 | Mean vs teams-only | Better in |
|---|---|---|---|---|---|---|
| Current rule (150/well, 20¢) | $29,853 | $17,580 | $28,183 | $42,332 | −$13,274 | 7 / 95 |
| **Teams only, pinch to them** | **$43,128** | $22,466 | $40,663 | $70,772 | — | — |
| Pit | $41,390 | | | | −$1,737 | 2 |
| 2 pits / 4 pits | | | | | −$2,488 / −$3,987 | 2 / 2 |
| Tank / 2 tanks | | | | | −$7,751 / −$15,276 | 0 / 0 |
| Pipeline | $35,016 | | | | −$8,111 | 0 |
| Pit → pipeline / pipeline → pit | | | | | −$9,960 / −$8,848 | 0 / 0 |
| Pit, tank, pipeline | $27,561 | | | | −$15,566 | 0 |

The offsets plan gives the same ordering: teams-only is best in 89 of 95, a pit in 5, the pipeline in 1.

**What this means:**
- **Under documented costs, the dominant play is to choke to the teams and build nothing.** No investment pays in more than a handful of worlds. Diminishing returns are steep: each extra pit costs its price and adds nothing.
- **The new hauling market is itself the largest change:** +$12,268 mean against the current rule (median +$10,037, p10 −$1,054).
  - Most of it is cheaper hauling near the railroad (3.7¢ × 2.5 road miles ≈ 9¢, against 20¢ flat).
  - The rest is lifting the 150-bbl cap.
  - It is a player-facing income change on its own, and needs its own approval.
- **Why storage does not pay:**
  1. Choking is free: oil held back is not lost.
  2. The tanks drain in months once uncapped (§0), so there is little time over which to earn on capital.
  3. Hauling binds only transiently: a median of 38 days in five years (p90 167). Teams arrive within weeks when demand persists.
  4. Rivals pinch to the same teams, so storage wins little extra share of a shared pool (company share 0.62 → 0.63 with a pit).
- **Losses and fire:** pits hold oil for days, so losses are a few barrels and fires almost nil.
  - The historical 8–10% applies to oil held for months. It appears only in the holding strategies (fires 0.21 per world with foresight holding).
  - This is consistent with history and not a defect, but it means the fire model will rarely be seen.

### 6.3 Sensitivity: what changes the answer

Mean value against teams-only (both plans pooled, 190), and how often each is best:

| Variant | Pit | Tank | Pipeline | Pit → pipeline | Best (top) |
|---|---|---|---|---|---|
| Base | −1,720 | −8,050 | −8,067 | −9,775 | teams 182, pit 7, pipe 1 |
| Pipeline $1,500/mile | | | −933 | −3,461 | teams 152, **pipe 34** |
| Pipeline $10,000/mile | | | −12,762 | | teams 183 |
| Teams 10 / 60 | −1,602 / −1,088 | | | | pit 30 / 4 |
| Elasticity 0.5 / 2 | −1,143 / −1,742 | | | | pit 18 / 9 |
| Pit cost 1¢ / 6¢ | −1,198 / −2,434 | | | | pit 18 / 6 |
| Pit fire 1% / 10% a year | no change | | | | — |
| Tank cost 30¢ / 80¢ | | −5,071 / −12,369 | | | — |
| Teams ceiling 40 | −7,147 | | −5,916 | | pipe 7 |
| Wet roads at ½ / ¼ | −1,947 / −1,951 | | | | pit 13 / 22 |
| Team lag 20 / 180 days | −1,153 / −2,441 | | | | pit 6 / 12 |
| Price σ 0.15 / 0.3 | | | −7,725 / −6,902 | | ≈ base |
| **Haul 10¢ a barrel-mile** | −1,770 | −6,133 | −1,034 | −2,597 | teams 160, **pipe 30** |
| **Haul 25¢ a barrel-mile** | −975 | −3,681 | **+3,594** | **+2,506** | teams 110, **pipe 80** |
| **Boom rates** (15¢, ceiling 40, wet ½) | −5,621 | −5,805 | **+1,565** | −3,887 | teams 133, **pipe 57** |
| Grandfathered year, then market | −2,521 | −8,481 | +643 | −104 | teams 77, pipe 73 |

**What this means:**
- **One assumption decides M10: what a barrel cost to haul.**
  - At documented Texas general freight, nothing is worth building.
  - At oil-field teaming rates of the kind documented in Pennsylvania (10–50¢ a barrel-mile in booms), the **pipeline becomes the situational choice**:
    - It pays within 2 miles of the railroad in most fields (at 25¢: 57 of 58 under a mile, 23 of 44 at 1–2 miles).
    - Beyond about 2 miles the field cannot afford it from its own cash. At 25¢, hauling costs more than the oil is worth from about 3 miles. Far fields are made poor, not rich, by distance.
  - Neither figure is a Gulf Coast 1890s rate. **This is the most important open historical question in M10.**
- **Pits and tanks do not pay in any variant tested,** including scarce teams, mud and boom rates.
  - This follows from free choking and fast-draining tanks, not from their prices: at 1¢ a barrel a pit still loses on average.
  - Historically, pits and tanks existed because flush wells could not be throttled safely or cheaply and oil had to go somewhere: Spindletop's gushers ran wild for days.
  - With free choking, the game has removed that reason.
- **Fire rates do not matter** at the holding times seen. The fire model is sound but nearly invisible.
- **The pipeline in the grandfathered year** (best in 73 of 190) is a transition effect, not a strategy. The old 150-bbl cap binds hard, and a line bypasses it. Letting the player end the contract at will (§3.3) removes the incentive.

### 6.4 Prices and hindsight (2 pits, holding vs not)

| Price model | Foresight (sees the world's next year) | Hindsight (the history books) |
|---|---|---|
| History (σ 0) | +$99 mean (better 105, worse 21) | +$125 (better 122, worse 3) |
| σ 0.15 | −$12 (92 / 23) | +$130 (121 / 3) |
| σ 0.3 | −$722 (97 / 51; p10 −$4,580) | +$138 (115 / 8) |

- Hindsight is negligible here, because there is little oil left to hold by 1892–1894 (§0).
- Uncertainty turns holding into a genuine gamble, as it was.
- Recommendation as in §4.

### 6.5 The first hour, beyond solvency (240 worlds each; M7 profiles)

| Start | Profile | Producing in 3 yrs | Solvent at 3 yrs | Wells drilled (median) | Took contract work | Producer's worth at 3 yrs (median) |
|---|---|---|---|---|---|---|
| $1,500 (today) | disciplined | **17.1%** | 21.2% | 2 | 60% | $27,032 |
| | informed | 11.7% | 11.7% | 2 | 87% | |
| $2,500 | disciplined | 22.9% | 31.2% | 2 | 43% | |
| | informed | 20.4% | 20.4% | 3 | 76% | |
| $4,000 | disciplined | **29.2%** | 48.8% | 3 | 30% | $29,255 |
| | informed | 26.7% | 26.7% | 4 | 67% | |
| $6,000 | disciplined | 32.1% | 70.8% | 3 | 15% | |
| | informed | 30.0% | 30.0% | 5 | 62% | |
| Syndicate $4,000 (50%, 180 days) | disciplined | 23.8% | 56.7% | 3 | 25% | $15,213 (+$13,802 to backers) |
| | informed | 21.2% | 34.6% | 4 | 60% | |

**Capital:**
- **Diminishing returns past about $4,000.** Production rises 17 → 23 → 29 → 32% (disciplined).
- The remaining failure is geological: the leading cause in every variant is "no oil within reach of the site". More money buys more holes, not better ones.
- Discovery rates are unchanged; the geology is untouched.

**Meaningful decisions and viable alternatives:**
- The disciplined profile has a viable alternative to drilling on: stopping, which keeps the company solvent.
- The informed profile does not. It drills until bankrupt in every world where it finds nothing: its solvency equals its production.
- More capital widens that difference (71% vs 30% solvent at $6,000). Capital rewards judgement rather than replacing it.

**Recovery:**
- Contract drilling is the main way back.
- Disciplined companies use it less as capital rises (60% → 15%).
- Informed companies keep relying on it (87% → 62%).

**Strategic differentiation:**
- The syndicate trades upside for safety:
  - solvency 57% against 21% (independent, $1,500) or 49% (independent, $4,000);
  - production 24% against 17% or 29%;
  - a producer worth $15,213 against $27,032 or $29,255.
- 32 of 240 syndicate companies missed the deadline and were called.
- It is a real choice, not a difficulty level: no variant is better on every measure.

**Second well:**
- "Able to finance a second well" equals "producing" in every variant.
- After first oil, money is never the constraint. The first hour's only gate is finding oil.

**Idle waiting:**
- After production, the disciplined profile's rig sits idle for want of a prospect (p90 about 920 days of the remainder). This is M10's and M11's opening.
- Before production, the profiles never idle: they walk or drill.

**What the harness cannot measure:**
- Command counts are fixed by the scripts: a median of about 100 commands, 74 of them walks, in every variant.
- Whether decisions *feel* meaningful, how long a person waits at the screen, and whether alternatives are visible to a person are **not** measurable by scripted profiles.
- They need a PLAYCRAFT playtest of the first hour, which this stage did not run. No such score is claimed.

### 6.6 Origins: what history supports
- **Both concepts are historical.**
  - The independent who runs out of money is Lucas at 575 ft.
  - The backed operator is Guffey and Galey on Mellon money, and Gladys City's Beaumont backers.
- **Terms are not documented.**
  - The modelled 50% share and 180-day deadline are estimates.
  - Real arrangements took a working interest and usually set a drilling obligation in the lease or contract.
  - The deadline should be a **spud** obligation, not a production one: that is what period leases required.
  - Modelled as a production deadline, it was harsher than history.
- **Recommendation for when origins are implemented:**
  - Independent at today's $1,500.
  - Syndicate at about $4,000 for a working-interest share, with a spud obligation.
  - Re-measure then. Not to be built before approval.

### 6.7 Mobile audit (PIXELCRAFT, iPhone 13 and 17, first hour)
- **Scores:**
  - overall **82** (visual 88.5, usability 72, consistency 85.4);
  - one screen captured, so confidence is low;
  - an advisory measure, not a gate.
- **Findings:**
  - no pressed states on controls;
  - touch targets under 44 pt and set too close together;
  - no `main` landmark;
  - small text;
  - generic-design tells: an accent stripe and eyebrow labels.
- **Words per screen (iPhone 13):**

| Screen | Words | Screens of text |
|---|---|---|
| Survey page after a dry hole | 361 | 1.66 |
| Opening field notes | 162 | 0.85 |
| Hole account (opened) | 140 | tall; its measure is unreliable |
| Rise case | 125 | 0.44 (at 14px) |
| Driller's advice | 100 | 0.42 |
| Ground reading | 98 | 0.35 |

- **Ranked prose-to-drawing changes:**
  1. the dry-hole survey page: draw the hole's tests on the section instead of listing them;
  2. the rise case: draw its status on the map;
  3. the field notes;
  4. advice.

  These belong with M10's map vocabulary (§3.2), not as a separate pass.

### 6.8 Recommendations
1. **Settle the hauling rate before building M10.**
   - It decides whether M10 has decisions at all (§6.3).
   - Target sources:
     - the USGS bulletin on the Corsicana field (1918);
     - the Texas Railroad Commission's early reports;
     - Sour Lake and Saratoga hauling in the 1890s;
     - Beaumont newspapers of 1901–02 (the Spindletop teaming boom, when wagon rates were reported).
   - Until found, model M10 at a documented *range* and pick the working value openly as calibrated.
2. **Re-scope M10a to where the decisions are:**
   - the shared hauling market;
   - choking;
   - the map showing teams, roads, queues and neighbours;
   - the pipeline as the investment that pays where hauling is dear;
   - the books made distinct.
3. **Do not build pits and tanks as investments yet.** Under free choking they never pay in any tested case. There are three honest routes, none tuned:
   - **(a) Defer them** to the Spindletop era (1901), when flush flows dwarf any teams and storage was the industry's response.
   - **(b) Make choking physical.** Hard pinching of a high-pressure flush well was dangerous and restricted. If history supports a cost (for example, a risk of blowing out around the casing), storage gains its historical purpose. *Needs research and your decision.*
   - **(c) Let the pit be the default** where oil goes when a well flows beyond the teams and is not choked: cheap, lossy and fire-prone. It is something the player sees and can avoid by choking, rather than an investment.

   **Recommended: (c) now, (a) for iron tankage,** with (b) investigated.
4. **The income change needs its own approval.** The documented freight rate raises a producer's five-year value by about 40% over today's rule. A boom-rate world lowers it. Either way, it changes M9b's measured economy.
5. **Starting capital: about $4,000 is where the returns flatten.** Do not change it before origins are designed (decided). When they are, the independent/syndicate pair above gives the choice historically.
6. **Fix the phantom rival tanks first** (§6.9). They inflate hauling demand and understate the rule of capture, which M10 relies on.
7. **A PLAYCRAFT playtest of the first hour** before M10.0's build: the harness cannot measure meaningful decisions or waiting.

### 6.9 A defect found (pre-existing; not fixed: player-facing)
- **The defect:** Rush oil wells often open a **phantom private tank**.
  - `resolveRival` rounds the well's depth to a foot. The trap lookup then misses the trap, and the reservoir falls back to a tank keyed by the well's id, with a default fill of 0.3.
  - Every such tank holds exactly 63,000 bbl and flows 700 bbl/day.
- **How often:** in the extracted fields, **59% of Rush taps** (177 of 300 passive; 127 of 217 with offsets) are phantoms, in **46 of 95** strike worlds. That is about 11 million bbl of oil that does not exist in the geology.
- **Effect:**
  - Rivals produce oil from nowhere.
  - They do not draw on the company's pool when they should, which weakens the rule of capture.
  - Under M10 they would compete for teams with phantom barrels.
- **Fix:** resolve the rival's tap with the unrounded depth, or snap to the trap's interval.
  - It changes rival production, so the field golden hash and M8b's Rush measurements move.
  - It changes no geology and no discovery rate. **Needs your approval.**

---

## 7. Decisions needed before M10a
1. **The working hauling rate:**
   - documented general freight (3.7¢ a barrel-mile);
   - oil-field teaming (10–25¢);
   - or a range resolved by more research first (recommended).
2. **Pits and tanks:**
   - (c) the pit as the place excess oil goes, with tanks deferred (recommended);
   - (a) both deferred;
   - or (b) research on physical choking first.
3. **The hauling market's income change** against today's rule (§6.8.4).
4. **The phantom-tank fix** (§6.9), before M10a.
5. **The first-hour playtest** (PLAYCRAFT) before any M10.0 build.

---

## 8. Historical sources consulted
- **Barrett,** *A History of Crude Oil Earthen Storage in Southeast Texas*, GCAGS (2008) (abstract):
  - pits of 25,000–350,000+ bbl;
  - 18.8 million bbl of earthen storage by 1904;
  - losses of 8–10% in the first year, then 3–5%;
  - leakage, evaporation, fire.

  [searchanddiscovery.com](https://www.searchanddiscovery.com/abstracts/html/2008/gcags/abstracts/barrett.htm)
- **PHMSA,** *Early Days in the Oil Industry*: wooden tanks about 1,200 bbl; wrought iron about 15,000 bbl. [primis.phmsa.dot.gov](https://primis.phmsa.dot.gov/stakeholder-comms/earlydays)
- **Petroleum History Institute:**
  - tanks to 35,000 bbl by the 1880s–1900s;
  - six-barrel wagons;
  - Van Syckel's 1865 line at about $1 a barrel against teamsters' $3–5 (about 50¢ on short hauls).

  [petroleumhistory.org](https://petroleumhistory.org/OilHistory/pages/Pipelines/van_syckel.html); [NPR, 2015](https://www.npr.org/2015/02/24/388729919/even-pickaxes-couldnt-stop-the-nations-first-oil-pipeline)
- **Texas State Library,** railroad exhibit: Texas teamsters about 20¢ a ton-mile. [tsl.texas.gov](https://www.tsl.texas.gov/exhibits/railroad/oil/page2.html)
- **Pipeline costs:** $7,500–10,000 a mile for early lines (NBER, *The American Petroleum Industry*); Tidewater's 1879 laying cost about $815 a mile without the pipe; gathering charges of 15–20¢ a barrel (1893).
- **Tarbell,** *History of the Standard Oil Company*: posted prices within 1892 from 53½¢ to 78⅜¢.
- **Business History Review,** "Lightning Strikes Back": lightning fires at tank farms; Standard's protection spending in 1881. No frequency is given.
- **Corsicana:** Cullinan's 1897–98 contract for 150,000 bbl at 50¢, with gathering lines and tanks. [TSHA](https://webarchive.library.unt.edu/web/20141206014205/http://www.tshaonline.org/handbook/online/articles/doc03)
- **Spindletop:** Gladys City (1892), Lucas's lease and first well, Guffey and Galey, the Hamills; the 1901 price collapse. [Lamar University](https://lamar.edu/spindletop-gladys-city/spindletop-history/index.html); [TSHA](https://webarchive.library.unt.edu/web/20141113221107/http://www.tshaonline.org/handbook/online/articles/dos03)
- **Not found:**
  - tank and pit prices;
  - 1890s Texas wages and teaming rates;
  - fire frequencies;
  - a small-line cost per mile in the 1890s;
  - syndicate terms;
  - Gladys City's capital.

---

## Appendix: reproducing Stage 1
- **Fields:**

  ```
  OUT=…/fields-$i.jsonl WORLDS=240 SHARD=$i SHARDS=4 npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m10-extract.harness.ts
  ```

  95 strike worlds.
- **Model:**

  ```
  IN=…/fields-0.jsonl,… OUT=…/model.json SENS=1 npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m10-model.harness.ts
  ```

  About 3 minutes.
- **First hour:** `tools/analysis/m7.harness.ts` with:
  - `START_CASH=1500|2500|4000|6000`;
  - or `START_CASH=4000 SYNDICATE=0.5 SYN_DEADLINE=180`.
- **None of these run in CI,** and none changes the game.
