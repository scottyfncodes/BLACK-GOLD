# M10, Oil Above Ground, and M10.0, the First Hour: plans and Stage 1 findings

> **Status: M10 closed (closeout accepted; §8f). The combined game-design review is open in `docs/COMBINED-REVIEW.md`. M11 is on hold, and every system and parameter is frozen until that review and the Origins discussion are complete.** Pits and tanks are deferred to the 1901 flush era (decided). Origins questions stay open (§8b); starting capital is unchanged.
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

**Stage 2 decisions (from the Stage 1 review):**
- **Stage 1 merged:** PR #21.
- **The phantom-reservoir fix:** approved, independently of M10 (§7.1).
- **Prices:** history is the default; seeded uncertainty is an option.
- **The grandfathered contract** is accepted, with exact parity tests.
- **Before any M10 implementation:**
  - historical research (§7.2);
  - the first-hour PLAYCRAFT assessment (§7.4);
  - the models rerun after the correction (§7.3).
- **Pits** are retained as a potential system. **Iron tanks** are deferred pending verification.
- **The hauling market's ~40% income increase is not approved.**
- **$4,000** is a candidate, not a decision.
- **No manufactured profitability:** no inflated freight, and no punitive mechanics without historical evidence.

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
| **One table of period economics** | Hauling, storage and pipeline costs | Starting capital, well costs, backers' terms | **`src/content/economy1890.ts` (built in Stage 1):** 45 figures, each classified (§5). The M10 model reads it; nothing in the model hard-codes a figure. The game does not read it yet. |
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

## 3. M10, oil above ground: plan (subject to the revised scope in §8)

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
| **Gameplay-calibrated** (chosen against measured play) | 8 | the starting cash; lease prices; the flat 20¢ haul; the 150 bbl cap; the oil advance; the teams' price elasticity |

**Not found despite searching:**
- tank and pit prices;
- 1890s Texas wages;
- any fire frequency;
- an 1890s per-mile cost for a small field line;
- 1890s Gulf Coast teaming rates;
- the capitalisation of Gladys City or of any Beaumont syndicate.

---

## 6. Stage 1 findings

> Measured before the phantom-reservoir fix. Where Stage 2 re-measured, §7 supersedes these figures; the conclusions that changed are named there.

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

## 7. Stage 2 findings

### 7.1 The phantom-reservoir fix (approved; implemented)
- **Cause:**
  - A rival's depth is the top of its pay, rounded to the foot, and its well was opened there.
  - That is often the rock just above the trap. The reservoir then fell back to a private 63,000-bbl tank the geology does not hold.
- **Fix:**
  - Rival wells are opened 2 ft into their pay (`RIVAL_TAP_INTO_PAY_FT`).
  - Probed on 160 rival oil wells: before, 72 (45%) missed the trap; after, all 160 find it, each the same trap a company well in that pay would draw.
- **Unchanged:** rival sites, outcomes, depths and timing; the company's wells (0 of 234 taps were phantoms); every geology regression; the ten-year golden hash.
- **New baseline:**
  - `GOLDEN_FIELD_HASH` is re-pinned to `0f1beb4df4fb21`. The probe shows the only difference is rv-8, which now draws the company's tank (the company's five-year oil there: 151,070 → 109,114 bbl).
  - A regression test fails if the offset is removed.
- **Existing saves:** rival wells already opened keep the tanks they were saved with. Wells still drilling when a save is loaded, and all later ones, open correctly.

**Impact on the 95 matched strike worlds (five years, the current hauling rule):**

| | Passive | With offsets |
|---|---|---|
| Rival taps that were phantoms | 177 of 300 (59%) → 0 | 127 of 217 → 0 |
| Rival oil taps in total | unchanged | unchanged |
| Worlds where rivals draw the company's pool | 27 → **54** | 33 → **57** |
| Company's oil sold, mean | 73,941 → **56,439 bbl (−24%)** | 90,458 → **75,128 bbl (−17%)** |
| … in the worlds the fix touches | −55% (33 worlds) | −35% (37 worlds) |

**What it means:**
- **Rival production:** rivals no longer produce oil from nowhere. About 11 million bbl of fictitious oil in place is gone, and rival wells now draw real shared pools.
- **Shared depletion:** in half of strike worlds, neighbours now drain the company's tank at the same 150 bbl a day a company well may take. Five-year sales fall by a quarter on average.
- **The rule of capture works as designed for the first time.** Offsets are worth more than before (+18,690 bbl with offsets against passive, from +16,517). The race for a shared pool is real.
- **The first hour is unchanged:** paired M7 runs give the same producing flag in every world and profile, identical results for every company without oil, and producers' worth −$5,620 mean (median 0; 15 of 41 disciplined producers affected).

### 7.2 Historical research (what was found; ratings as in §5)
Primary hosts (USGS Bulletin 282, the Portal to Texas History, TSHA) could not be fetched from this environment. Findings come from search passages and secondary sources, and should be checked against the originals before they become final citations.

- **Teaming rates:**
  - No Texas oil-teaming rate was found for 1894–1903.
  - Texas general wagon freight: about 20¢ a ton-mile, "though rates varied with weather, grazing, and return loads" (TSL; TSHA).
  - Pennsylvania in the 1860s: about $4 a barrel to railheads 20–30 miles away (13–20¢ a barrel-mile), and over $1 for short hauls. Rates rose with "the depth of the oily mud". Six barrels, about a ton, to the wagon. About 3,000 teamsters at Pithole within months.
  - Early Spindletop oil went by tank car and barge; 500 tank cars were added in February 1902.
  - *Derived for the game:* about 4¢ a barrel-mile in normal conditions and 3–5 times that in a boom or the wet. Short hauls carry a large fixed cost per barrel.
- **Choking and shutting in:**
  - Before 1901 a true gusher could not practically be shut in: the Lucas well ran nine days until the Hamills improvised a valve.
  - Fire was a stated reason to delay shutting in (*American Heritage*, 1958, from a participant).
  - Equipment to shut wells in better came after the turn-of-century gushers.
  - Producers had every reason not to pinch: the rule of capture made each owner "produce them as rapidly as possible to prevent drainage". This last point is *indicated*, not stated for 1901 specifically.
  - Blowouts or cratering caused by shutting in: **not found.**
  - Flowing life at Spindletop was "often only a few weeks and rarely more than a few months" (Fenneman, USGS Bulletin 282, 1906). This **supports** the game's fast-draining tanks (§0); it does not undermine them.
- **Storage:**
  - Earthen pits were the immediate answer to flush heavy crude (1901 on): 25,000–350,000 bbl, gumbo clay levees, losses of 8–10% then 3–5% a year (Barrett).
  - Examples: a 110,000-bbl pit (Sun), a 250,000-bbl pit begun in August 1901 (Alamo), and a 10-million-bbl earthen storage contract in 1902 (McSwain, *Cite* 79).
  - Early 1901 had no storage at all: oil lay in a "lake" behind dykes.
  - Fires: Spindletop twice in early 1901, one lit by a locomotive spark; Batson 1903–04, a well and two 1,200-bbl tanks lost. A frequency is not found.
  - Tank sizes: wooden 230–1,235 bbl and riveted steel to 35,000 bbl (Oil Well Supply catalogue, 1892). Tank prices: **not found.**
- **Who built what:**
  - At Corsicana, the purchaser and refiner (Cullinan, 1897–98) laid the gathering lines and built the tanks, a "$150,000 project", while producers drilled.
  - At Spindletop, Guffey's line ran 11 miles to the railroad "in two weeks' time" (Texas Historical Commission).
  - **No evidence of small producers building their own lines.**
  - Gulf Coast gathering tariffs: **not found.**
- **Prices:** Corsicana rose from 50¢ (1897) to 98¢ (1899) and $1.10 (1900). Spindletop collapsed to a few cents in 1901 and recovered to about 21–35¢ by 1902–03.

**Implications:**
1. A freight rate for the game is a derived estimate. Its most defensible shape is **a fixed charge per barrel plus a modest rate per mile, rising in the wet and in a boom.**
2. **Choking was not free, but its cost was the rule of capture, not a mechanical penalty.** With rivals now really draining shared pools (§7.1), that cost is in the game already, with no invented risk.
3. **Pits were the producer's own tool,** whereas **iron tanks and pipelines were the purchaser's.** In 1890–1901 a small company did not lay its own line.

### 7.3 The models rerun on the corrected fields
**Validation:** the model reproduces the game's own five-year sales (median ratio 1.012, p10 1.001, p90 1.099).

**Base case** (documented freight at 3.7¢ a barrel-mile, distance only; both plans, 190 field-plans):

| | Before the fix | After the fix |
|---|---|---|
| Teams-only mean value (passive) | $43,128 | $36,671 |
| Pit, mean vs teams-only | −$1,720 | **−$1,190** |
| Pit, best in | 7 | **24** (9 of 63 passive and 15 of 64 offset plans where rivals share; 0 where none do) |
| Pipeline, mean vs teams-only | −$8,067 | −$8,216 |
| Hauling market vs today's rule | +$12,268 | +$11,715 (not approved) |

**What the fix did to the infrastructure case:**
- The pit now has an authentic, situational purpose. When neighbours draw the same pool and the teams are short, the oil a company cannot haul is better in its own pit than in a neighbour's wagon.
- This happens only with rivals present and is strongest where hauling binds:
  - pit best in 55 of 190 with 10 teams;
  - 51 with muddy winters (trips at ¼);
  - 40 with pits at 1¢ a barrel.
- No price was changed to produce this.
- The mean is still slightly negative: a pit is the right call in some fields, not in most.

**A fixed hauling charge (§7.2 implication 1), calibrated to be income-neutral at the median field:**

| | Teams-only mean | Pit vs teams | Pipeline vs teams | Best |
|---|---|---|---|---|
| Today's rule (150/well, 20¢ flat) | $30,030 | | | |
| Distance only (3.7¢/mile) | $41,745 (**+39%**) | −$1,190 | −$8,216 | teams 166, pit 24 |
| **Fixed 10.9¢ + 3.7¢/mile** | $32,399 (**+8%**) | −$2,358 | −$2,405 | teams 124, **pipeline 59**, pit 7 |
| Fixed, with scarce teams and wet roads | $22,188 | −$6,643 | −$313 | teams 132, pipeline 58 |

- With the fixed charge, the hauling market is close to income-neutral. The remaining +8% comes from lifting today's 150-bbl cap, not from cheaper freight.
- Distance cuts both ways against today's rule:
  - under 1 mile: +$12,659;
  - 1–2 miles: +$5,718;
  - 2–4 miles: −$3,676;
  - 4 miles or more: −$11,258.
- The pipeline becomes the situational choice for near-rail fields, because it saves the per-barrel charge. That is what pipelines historically eliminated.
- But the research says small producers did not build them (§7.2 implication 3). That is the reason for the scope in §8.

**Prices and hindsight on the corrected fields:**
- Hindsight from the history books gains +$44 (better in 88, worse in 5): negligible.
- At σ 0.3, holding with foresight loses −$803.
- As decided, history stays the default and uncertainty is an option.

**The grandfathered transition:** after one contract year, the market beats the old terms in 151 of 190 (mean +$974, p10 −$7).

### 7.4 The first-hour assessment (PLAYCRAFT, with a played session)
**Method:**
- PLAYCRAFT's pass on the built game (phone and desktop) scored the first hour **70** (medium confidence; coverage 1.0; 40% strong evidence). It was given:
  - the matched-world evidence;
  - the judgements from one session I played on an iPhone 13 (seed `ac901e6d25c2742e`), the captures kept in `gitcraft-out/playcraft/m10_first_hour_session/`.
- **Category scores:**
  - core gameplay 85;
  - technical 90;
  - mobile 75;
  - controls 73;
  - progression 73;
  - replayability 70;
  - presentation 65;
  - game feel 61;
  - difficulty 58;
  - player experience 54.
- Some generated items (screen shake, hit-stop, input buffering) are action-game criteria and do not apply here.
- The history's "66 → 70" compares a differently scoped run and is not claimed as an improvement.

**The session:**
- Walk and ask (wrong survey, 9 days, $12), then walk and the geologist on Big Hill's own survey: rock "400 to 650 ft".
- Leased at the lower offer ($415). Drilled the crest; tools stuck four times between 534 and 607 ft ($60 and days each). Dry at 610 ft with the money gone, a rainbow of oil at 465 ft.
- Two contracts restored $648. A flank hole stuck at 151 ft and came in dry at 302 ft.
- The company was finished on day 273.
- Truth afterwards: the caprock lay at 620 ft, 10 ft below the first hole. But no dome in this world holds oil within reach: **no play could have won it.**

**Answers to the questions asked:**
1. **Player agency versus geological luck.**
   - In **30%** of worlds no reachable oil exists anywhere (167 of 240 hold some within 1,476 ft). Where it exists, it underlies only about 2% of survey ground.
   - Producing within three years:
     - blind 2.5%;
     - informed 11.7%;
     - disciplined 17.1%;
     - truth-sited ("omniscient") 50.0%.
   - Luck sets the ceiling; play decides a great deal beneath it.
2. **Whether intelligent interpretation improves outcomes. Yes, strongly.**
   - Reading the evidence multiplies success about seven times over blind siting.
   - Given an oil-bearing first site, discipline finishes 59% of holes on oil against 38%.
   - No profile has ever produced after a barren first site. The first site is the whole game at $1,500.
3. **Decision frequency and trade-offs.**
   - 16 decisions in 273 game days. The good ones are priced and real: offer vs asking, fish $60 vs abandon, contract vs sell the rig.
   - Between them, drilling is watched rather than played: at 1×, about 5 s a game day.
4. **Waiting, pacing, dry-hole recovery.**
   - Recovery exists and is explained clearly: contract work, then "drill again". But it is a run of Skips with no decision.
   - Repeated stuck tools (four in 73 ft) drew no counsel from the driller.
5. **Starting capital and the syndicate:** §6.5. $4,000 is where returns flatten (disciplined 29% producing, 49% solvent). The syndicate is a real trade. Both remain candidates, not decisions.
6. **Whether failure feels understandable and instructive. Understandable, yes; instructive, not enough.**
   - The dry-hole account is excellent on what was seen and not known.
   - The end sheet tallies spending and samples, but does not name the decisions that cost the most (repeated fishing; stopping short of the geologist's window).
   - Nor does it say that the country may simply be barren.

**Defects and friction found (not fixed; first-hour UI, for the M10.0 build):**
- **Gossip:** "Nobody in Beaumont has a good word for that land" was labelled *favourable*. `fieldwork.ts` picks the sentence independently of its stance.
- **Off-screen first step:** on iPhone the goal, the "Next:" step and the survey panel all open below a 1,000-px map, so a tap on the map changes only an outline on screen.
- **Hills and surveys:**
  - Tapping beside a hill selects a neighbouring survey, while its panel still shows that hill's case.
  - Zoom recentres away from the selection.
- **The world after the end:** the world runs on after "The company is finished" (a delay rental was paid in 1891).

### 7.5 Remaining uncertainties
- **No Texas oil-teaming rate.** The fixed-plus-mileage shape is supported in kind (Pennsylvania), and its level is calibrated.
- **No 1890s pit or tank prices, and no gathering tariffs for the Gulf Coast.** Pit cost is the most sensitive figure for the pit's case: at 1¢ a barrel it is best in 40 of 190, at 6¢ in 17.
- **No fire frequency.** Fire barely matters at the holding times seen.
- **Whether small Texas producers ever laid their own lines before 1901:** none found.
- **Primary sources not yet read** (network): Fenneman 1906, *Mineral Resources* 1895–1905, and the Beaumont newspapers. They would settle the teaming rate and pit costs. Allowing `pubs.usgs.gov` and `texashistory.unt.edu` in this environment's network would let the next stage read them.
- **The model's limits stand:**
  - exogenous rival drilling;
  - no reinvestment or borrowing;
  - five years.

---

## 7b. Stage 2b: first-hour stabilization and primary sources

### 7b.1 The first-hour stabilization (PR: "First-hour stabilization")
None of these fixes touches drilling odds, geology, starting capital or the economy. A strip-probe of the golden runs shows play identical before and after: only words and one new count differ.

| Problem (§7.4) | Cause found | Fix |
|---|---|---|
| Gossip contradicting its label | The sentence was drawn at random, apart from the stance | Each stance has its own lines (`GOSSIP`); a test checks every gossip record against its stance |
| First step and survey panel off-screen on a phone | Both lived below a 1,000-px map | A line on the map itself (phones only): "Next: …" with **More ↓**, or the selection's name with **Its notes ↓**. Staking a well brings the map back into view |
| Wrong survey beside a hill | The rise's case showed on a neighbouring survey without saying where the crest was; zoom recentred away | The case now says "The crest of Big Hill is on the N. Bell survey, not this one", with a link to it. Zoom keeps the selected survey under the finger |
| The driller silent during stuck tools | **Unanswered counsel lapsed silently.** An hour of play counts as "drill on", and at 1× an hour is one second, so Skip ran past it. In the played session, casing was advised 8–10 times and never seen; the stuck-tools advice lapsed the same way | Every lapse is announced ("no word from you, so no pipe: I'll drill on with the hole open"). The stuck-tools counsel names the history and the cause ("Fast again at 602 ft: 2 times on this hole… It's the open sand caving on them… I'd run the 10-inch"). While the tools stay fast, his standing counsel rides in the stuck message. The well counts counsel not taken (`unheeded`) |
| The world running on after the end | The runtime kept advancing time | Once the company is finished, the clock stops and the player is told why |
| An end that explained nothing | The end sheet only counted samples | The end sheet now separates three things, from the company's own records only. **How the money went:** fishing jobs and their cost; holes abandoned "when the money ran out, not because the hole was finished". **The choices that cost the most:** holes stopped short of, or inside, the depths the company itself expected rock at the spud (its evidence before that day only), and counsel not taken. **What the ground showed:** holes, depths, rises drilled near, rock met, and the honest limit: "Whether oil lay within reach… the company never learned. Some country holds none at all; some holds it where no hole of the company's went." No truth is consulted |

- **Golden hashes, re-pinned with strip-probes (play identical):**
  - ten-year `0ec7ccad790c9c`;
  - version-2 `065856a2f9a063`;
  - field `14b0783db32bdd`.
- **Tests:** 281 unit tests (new: `tests/app/stabilization.test.ts`) and 82 e2e (new: `first-hour.spec.ts`; `guard.spec` reads the new end sheet).

### 7b.2 Primary-source research (`docs/research/m10-primary-sources.md`)
Read directly: USGS Bulletins 212 (1903) and 282 (1906), *Mineral Resources* 1900–1905, the *Oil Investors' Journal* 1902–05, and the *Manufacturers' Record* (1900). The Portal to Texas History could not be searched by an agent (a human-verification challenge, and robots.txt), and was not circumvented.

- **Teaming rates:** **still not found for Texas oil.**
  - Wagons carried 6–8 barrels.
  - Rail from Sour Lake cost about 15¢ a barrel, "equal to the piping charge".
  - The haul rate stays a provisional gameplay calibration, as decided.
- **Shutting in:** documented as ordinary practice for want of an outlet ("closed until such times as the owners could make arrangements to dispose of the oil").
  - The risks are anecdotal: casing blown out under closed-in pressure, and wells that would not flow again after the Sour Lake fire.
  - **No penalty for choking is supported.** The rule of capture remains its only cost.
- **Storage costs, documented:**
  - earthen 7.2¢ a barrel (1901) to 13¢ (1901–04);
  - iron or steel 25¢;
  - wooden 37½¢.
  - Storage was built for fields making tens of thousands of barrels a day.
- **Lines:**
  - Owned by purchasers and refiners (Cullinan at Corsicana; Guffey, the Texas Co., Security).
  - Tariffs of 5–15¢ by distance, plus 5¢ to load cars, 1¢ a barrel a month for storage, and a 3% sediment deduction.
  - A proposed 1905 bill set 5¢ for 5 miles, then ¼¢ a mile: fixed plus mileage.
- **Prices:**
  - Corsicana 50¢ → $1.11 → 67¢ (1897–1900);
  - Spindletop 17½¢ (1901), 22¢ (1902);
  - Sour Lake 15–60¢ within 1903.

### 7b.3 The model with documented costs (corrected fields; fixed-plus-mileage haul)
| Costs | Pit vs teams-only | Pit best in | Iron tank vs teams-only | Purchaser-scale line best in |
|---|---|---|---|---|
| Provisional (pit 3¢, iron 50¢) | −$2,358 | 7 of 190 | −$7,951 | 59 |
| **Documented: pit 7.2¢, iron 25¢** | **−$3,017** | **4** | −$4,683 (never best) | 59 |
| Documented: pit 13¢ | −$4,242 | 0 | | 59 |
| 7.2¢, scarce teams and wet roads | −$6,350 | 0 | | 58 |
| 7.2¢, 10 teams | −$3,265 | 3 | | 63 |

**What it means:**
- **At documented prices, a company pit almost never pays** on the fields this game makes. They are fields of hundreds to under two thousand barrels a day, which a town's teams can carry within weeks.
- Historically, pits answered Spindletop-scale gushers making tens of thousands of barrels a day, when there was no outlet at all. That problem is not in Era I's geology, which is frozen.
- Iron tanks never pay, and they were the purchaser's.
- The economics do not support pits in M10a. Inflating their value would be the manufactured incentive you ruled out.

---

## 8. Revised M10 scope (proposed, revised after Stage 2b)
**The principle:** each structure exists because it solves a problem the simulation now really has, built by whom history says built it.

**M10a, the oil's way to market:**
1. **Hauling, field-wide, shared with rivals:**
   - fixed plus mileage, calibrated income-neutral at the median field (approved; a provisional calibration, not a historical Texas rate);
   - teams that come and go with a lag;
   - slower in the wet months.
2. **Choking (approved), with no penalty.** Shutting in for want of an outlet is documented practice. Its cost is the neighbour's draw.
3. **The books made distinct:** produced, pinched, hauled, drained by neighbours, sold.
4. **The map shows the bottleneck:** teams on the road, a queue at the well, neighbours on the pool.
5. **The grandfathered contract,** with exact parity tests.
6. **Pits and tanks: deferred to the 1901 flush era (decided).**
   - The primary-source research and documented costs are kept (§7b, `docs/research/m10-primary-sources.md`).
   - No incentive is to be manufactured to bring them back early.

**M10b, the purchaser's line:**
- When a field's output justifies it, a purchaser lays a gathering line at a documented tariff (5–15¢ by distance, plus loading) and buys at its posted price, as Cullinan did.
- It is decided on public facts, not scripted.
- The player chooses between the line and the teams.
- This is where the model finds the situational decision: best in 58–63 of 190 field-plans, near the railroad.

**Deferred:** company-owned pipelines (the Industrialist stage), tanks, competitor storage, origins and starting capital.

**Measures for M10a:**
- company share of shared pools;
- oil pinched and drained;
- choking decisions a year;
- income against the current rule (income-neutral at the median field, by construction).

---

## 8b. Design questions for Origins (questions only; no solutions proposed)
The played session and the measurements raise these. They are not necessarily bugs. Each is set down so Origins can decide it deliberately.

1. **Passive drilling.**
   - Between the driller's questions, a hole is watched rather than played: 16 decisions in 273 game days in the session, and about 5 s a game day at 1×.
   - Is that the right rhythm for a wildcatter's first hole, as it was historically (weeks of waiting on the bit)?
   - Or should the company have things to do meanwhile, and if so, which would be historical rather than invented?
2. **Repetitive recovery through contract work.**
   - Contracts restore the company ($400 per 30 days), but taking them is a run of Skips with no decision.
   - In the session, a company with $32 and only contract work open simply waited, for years of game time.
   - Should recovery ask anything of the player? Is the wait itself the cost? Should an Origin (a syndicate, say) change what recovery means?
3. **The barren world.**
   - In 30% of worlds no oil lies within the cable tool's reach on any survey.
   - The player cannot know this, and the end account now says so honestly.
   - **Meaningful uncertainty:** a world where reading the evidence would have found oil, and the player did not.
   - **No viable path:** a world where nothing could.
   - Should Origins guarantee that some path exists (and if so, how, without telling the player or touching frozen geology), or offer ways to leave barren country (new country, a different county), or accept it as the history of most wildcatters?
   - A related measurement: even with perfect knowledge, 50% of worlds produce within three years. How much of the other 50% is money, and how much is reach?
4. **Starting capital:** $4,000 remains a candidate; nothing changes before Origins.

---

## 8c. M10a as built, and its validation

### What was built
- **Hauling (company/haul.ts):**
  - **Teams shared by every operator:**
    - The field's teams (starting at 25) are shared by the company and the Rush.
    - Each well asks the teams for its oil: open, or as the company has set it.
    - When the teams are short, every well gets the same share. What they cannot carry stays in the ground.
    - Teams come toward the field's demand over about 60 days, and leave when it falls.
  - **The rate:**
    - A barrel's rate is a fixed charge plus wagon freight by the road mile, rising with the shortage (lagged about 10 days, capped at 4×).
    - **Provisional gameplay calibration:** the fixed charge of 10.9¢ is set so a field at the median distance pays the old 20¢. It is not a documented Texas rate.
    - Wagon freight is derived from a documented general freight rate. The lags and the cap are estimates.
    - Every figure, with its standing, is in `economy1890.ts`, which the game now reads.
  - **Nobody hauls at a loss:** a well whose rate would match what its barrel fetches after the royalty waits in the ground. This is a standing behaviour, not a click.
- **Choking:** a well is set Open, ¾, ½, ¼ or Shut in, and the setting stands until changed.
  - There is no mechanical penalty (decided). The oil stays in the tank, and neighbours on the same pool may draw it.
- **The books, kept apart:** each well records, every month:
  - what it could have made open;
  - what was held back by the company;
  - what was held back by hauling;
  - what it sold, the revenue received, the hauling, the royalty, and the net.

  The ledger's hauling entry is the real month's cost.
- **Seen before committing capital:** a survey's notes quote the road miles to the railroad, the rate at today's going rate, whether the teams are short, and what a barrel leaves after royalty and hauling.
  - The rig's capping button and the first-oil sheet say how the oil will be hauled.
- **On the map:**
  - each producing well's wagon road to the railroad, with wagons on it in proportion to its barrels;
  - its rate at field scale;
  - barrels waiting at the well when held back for want of teams;
  - a valve mark when pinched or shut in;
  - neighbours' roads in ink.
- **The grandfathered contract:**
  - **How it applies:** a schema-9 save with wells on its field loads with a standing contract on the old terms (150 bbl a day per well at 20¢) for a year from loading, or until the player ends it.
  - **Parity:** a test replays a save recorded by the pre-M10a build day by day for 364 days, and matches its producers' barrels, every tank's draw and the cash exactly.
  - Pinching is refused while the contract stands. The notes show the contract and its end date.
- **Before first oil, nothing changes.** A world without a well carries no hauling state, and the ten-year golden hash is unchanged. The field golden is re-pinned on purpose.
- **Unchanged:** geology, drilling odds, starting capital, the bank (which still values oil at a flat 20¢ haul), and the oil price series.

### Validation in the game (95 matched strike worlds, five years, paired against the old rule)
| | Passive | With offsets |
|---|---|---|
| Net oil income (gross − hauling − royalty), mean change | **+$4,053 (+17%)** | **+$1,183 (+3.5%)** |
| Median change | +$4,112 | +$1,549 |
| Better / worse | 62 / 33 | 51 / 44 |
| Oil sold | +16% (the 150-bbl cap lifted) | +12% |
| Hauling, ¢ a barrel: under 1 mile / 1–2 / 2–4 / 4+ | 14 / 19 / 32 / 41 | 14 / 20 / 33 / 44 |
| Income change: under 1 mile / 1–2 / 2–4 / 4+ | +60% / +30% / −6% / −33% | +39% / +10% / −20% / −46% |
| Teams short at some time | 59 of 95 worlds (median 40 days, p90 130) | 61 of 95 (median 20, p90 80) |
| Rate at its highest (p90) | 2.0× | 2.0× |
| Wells waiting for a payable rate | none | none |

**What it shows:**
- **The rate is neutral at the median field, as calibrated:** 19–20¢ at 1–2 miles.
- **Income is not strictly neutral:** +17% passive and +3.5% with offsets. The difference is volume: the old 150-bbl cap is gone, so wells flow what the teams carry. Pooled across both plans, the change is about +9%, as Stage 2 predicted (+8%), and far below distance-only pricing (+39%).
  - If you want income strictly neutral at the median field, a fixed charge of about 15¢ (instead of 10.9¢) would remove the volume effect (§9).
- **Distance now matters both ways,** as intended: near-rail fields gain, and far fields lose a third or more.
- **The teams bind for weeks in most fields,** and the rate roughly doubles at the worst. That is the transport bottleneck, visible on the map and in the notes.

**Shutting in is penalised only by neighbours (paired: shut in for the first 180 days, then opened, versus open throughout):**

| | Oil sold over five years | Net income |
|---|---|---|
| No neighbours on the company's pool (41 worlds) | **±0 bbl** | −$2,400 (the same oil sold in later, cheaper years) |
| Neighbours on the pool (54 worlds) | **−39,733 bbl (−67%)** | −$17,257 |

That is the rule of capture, and nothing else.

**Not yet measured:** the first hour is unchanged by construction, since nothing changes before the first well. A PLAYCRAFT pass on a producing field should accompany M10b's review.

---

## 8d. M10b as built: the purchaser's gathering line

### Design
- **Who lays it (company/purchaser.ts):**
  - A purchasing company of the game's own making (no real firm is named) lays a line from a field to the railroad, for its own reasons.
  - It looks at the field's public shipments, everyone's, the Rush's included. If the tariff and loading on half of today's runs would pay for the line within two years, and the field has kept that up for two month-ends, it lays the line.
  - Laying takes 14 days plus a day a mile.
  - Wells within 1.5 km of the field end may run oil to it. Capacity (1,900 bbl a day) is shared in proportion; what it cannot take goes by the teams.
  - It is taken up after three months in a row of runs below its keep (3,000 bbl a month), and the wells go back to the teams.
  - Nothing is laid for the company's sake. It does not come at all to a field that does not ship enough.
- **Charges, from the documented schedules:**
  - tariff 5¢ for a run of up to five miles, then ¼¢ a mile;
  - loading on cars 5¢;
  - storage 1¢ a barrel a month, from the day oil is run to the month's sale;
  - 3% deducted for sediment.

  In all, about 13¢ a barrel at 1890 prices. The line's charges and the teams' hauling are separate lines in the books and in each well's month.
- **Wagons:** they stay where no line reaches, before a line comes (the flush), beyond its capacity, and whenever the company sends a well's oil by the teams.
- **Acreage:**
  - Land within a line's reach asks 1.5× (a calibration).
  - The plate now prices land by exactly the public facts the owner does. Before M10b the lease panel omitted rival strikes and could quote less than the company was charged; that is fixed.
- **Legible:**
  - before leasing: the survey quote gives the teams' rate and any line's all-in rate, or says none reaches and why one might come;
  - during production: line status, the well's route, and the month by route;
  - on the map: the purchaser's line in ink (dashed while laying), its reach, and the well's lateral;
  - in the news: laid and taken up.
- **Saves:** no schema change; the new fields are optional. No purchaser comes while a grandfathered contract stands, so its parity holds. A v10 save simply plays on.
- **Unchanged:** geology, drilling odds, starting capital, the bank, prices, and the M10a calibration (10.9¢ fixed, as decided).

### Historical standing (what is documented, and what is not)
| Element | Standing |
|---|---|
| Purchasers, not producers, laid gathering lines and tankage (Cullinan at Corsicana; Guffey, Texas Co., Security) | Documented (ManRec 1900; MR 1903–04; B282) |
| Tariff 5–6¢ for short runs; 12–15¢ to Beaumont and Port Arthur | Documented (OIJ 1903–05) |
| Tariff form "5¢ to five miles, then ¼¢ a mile" | **A proposed 1905 bill, not law** [OCR]; used for the shape only |
| Loading 5¢; storage 1¢ a month; sediment 3% | Documented (Texas Co. 1905; Guffey 1905) |
| Line cost $4,400 a mile | Derived from trunk-line totals (MR 1901); a high figure for a field line |
| Capacity 1,900 bbl a day | Documented order of magnitude (Van Syckel's 1865 line); not a Gulf Coast field-line figure |
| Lines laid fast: "11 miles… in two weeks" | Documented (THC marker); laying days otherwise estimated |
| How a purchaser judged a field (two-year payback, half of today's runs, two proven months, 1.5 km reach) | **Estimated; no purchaser's criteria found** |
| Lines taken up as fields declined | Indicated (Batson's steel tanks "rapidly being removed to newer fields", B282 p.56); the threshold is estimated |
| Land near a line asks more (1.5×) | **Calibrated; no figure found** |
| The purchaser buys at the railhead price | **A simplification.** Purchasers posted their own prices ("compelled to accept the pipe-line quotations", ManRec 1900) and made term contracts (Guffey–Shell, 25¢ for 20 years). Not modelled |

### Validation (95 matched worlds, five years, in game; net oil income = gross − hauling and line charges − royalty)
| | Passive | With offsets |
|---|---|---|
| Original rule (150 bbl a well a day, 20¢) | $23,603 | $34,243 |
| M10a (teams market) | +17.2% | +3.5% |
| **M10b (lines)** | **+23.5%** | **+11.4%** |
| M10b, but the company always sends by the teams | +17.7% | +5.8% |
| M10b against M10a, paired | +$1,490 mean; better 71, same 24, worse 0 | +$2,736; better 76, same 19, worse 0 |

**By geography (passive):**

| Miles to the railroad | Worlds where a line came | M10b against M10a | Line against teams, where a line came | M10b against the original |
|---|---|---|---|---|
| Under 1 | 29 of 29 | +$518 | +$402 (line better 29/29) | +62% |
| 1–2 | 21 of 22 | +$1,804 | +$1,723 | +38% |
| 2–4 | 18 of 30 | +$2,251 | +$3,539 | +3% |
| 4 or more | 3 of 14 | +$1,378 | +$5,854 | −27% |

- **Access:**
  - A line reached a company well in 71 of 95 worlds (passive) and 76 of 95 (with offsets).
  - It opened a median 70 days after the strike (106 with offsets; p10 60–77, p90 130–154).
  - Every line laid was taken up within the five years as its field declined.
- **Competition:** with rivals on the company's pool, M10b adds +$1,405 (passive) and +$3,435 (offsets) over M10a; without rivals, +$1,602 and +$1,774. Rivals' shipments help bring the line, and rivals run to it too.
- **Timing:** wagons carry the flush (the first two to four months, the biggest barrels) and the line carries the decline.

### Findings: dominant strategies, exploits, readability, compromises
1. **The per-well line or teams choice is dominated.** Where a line reached a well, running oil to it was better in every one of 147 cases, near the railroad included.
   - The real decisions are upstream:
     - where to lease (distance decides access);
     - how far to develop a field (lines come to volume; offsets fields drew lines in more worlds);
     - the lease premium near a standing line.
   - A genuine trade-off at connection would need the purchaser's own posted price or term contracts. The evidence is thin, so I recommend research, not invention.
2. **Geography is the strongest economic force.** Near-rail fields gain most. Far fields lose against the original rule even with lines, because lines rarely reach them. This is intended, and legible before leasing.
3. **No exploit was found** in the matched runs: no hauling at a loss, no free storage, no line laid without shipments.
   - Not measured: lease speculation on land near a standing line. The 1.5× premium is meant to price it in.
4. **Readability:**
   - Fixed in this pass: sediment was read as oil "held back", and the month's "made" counted barrels after the deduction.
   - Fixed in this pass: the lease panel's price omitted rival strikes.
   - Left at M10b: the purchaser's line was fine and small at county scale. Fixed in the closeout (§8f.2).
5. **Historical compromises:** the purchaser buys at the railhead price; its judging criteria, reach, upkeep and the lease premium are estimates or calibrations, named as such in `economy1890.ts`.
6. **Income:** M10b raises a producer's five-year net oil income by +23.5% (passive) and +11.4% (with offsets) over the original rule, as decided, with no rebalancing elsewhere. Production also ends sooner: fields drain in months, and all lines were taken up within five years.

### PLAYCRAFT, the producing field (M10a and M10b together)
See §8e.

---

## 8e. PLAYCRAFT: the producing field (M10a and M10b together)
- **Method:**
  - A pass on the built game (phone and desktop).
  - With the matched-world evidence and judgements from one producing field I played on an iPhone 13 (seed `00000000000e0895`): drilled, capped, ran it for a year, a line laid and opened.
  - Captures in `gitcraft-out/playcraft/m10b_producing_field/`.
- **Score:** **72** (medium confidence; coverage 1.0; 37% strong evidence).
- **Categories:**
  - technical 90;
  - mobile 84;
  - progression 80;
  - core gameplay 72;
  - replayability 70;
  - game feel 69;
  - player experience 67;
  - controls 66;
  - presentation 64;
  - difficulty 59.
- **Not applicable:** generated action-game items (screen shake, opponent AI, input buffering). The history's comparison is to a differently scoped run and is not claimed as improvement.

**What works:**
- Transport economics are legible before leasing: the road, the teams' rate, any line's all-in rate, and what a barrel leaves.
- The month's account keeps made, held back, run to the line, sediment, sold, charges, royalty and received apart.
- Lines arrive for the field's own reasons, and go when it declines.

**What does not, or not yet:**
- **The line or teams choice is not a decision** (dominated; §8d.1).
- **Production is watched, not played:**
  - After capping, a year passes in a few Skips with at most one choice.
  - Cash rose to $42,237 by the first September, with little to spend it on.
  - This is the gap M11's rigs and the Origins questions are for, not M10.
- **The purchaser's line was small at county scale.** Fixed in the closeout (§8f.2).
- **Fixed during the pass:** sediment read as oil held back, and "made" counted after the deduction.

---

## 8f. M10 closeout

Done after the combined review. Scope is narrow: no new transportation mechanics and no parameter changes. Harness: `tools/analysis/m10-closeout.harness.ts`, run on the same 95 matched strike worlds as §8d (240 seeds sampled), five years from the strike.

### 8f.1 Land speculation around purchasers' lines
**The test:**
- Once a line opens, the company leases the free survey nearest the line's field end (within its reach) at the asking terms.
- It drills there, and is compared with the same world left alone.
- The truth sealed from the player is used only to explain outcomes, never to choose the site.

**Results:**

| | Worlds |
|---|---|
| A line opened | 71 |
| No free land within reach (rivals or the company already held it) | 28 |
| Could not lease or spud | 1 |
| Speculated | 42 |

Outcomes of the 42 speculations:
- **Struck oil: 9 of 42 (21%).** The other 33 were dry, abandoned or given up.
- **Change in five-year company worth:**
  - median −$1,822;
  - mean +$251;
  - range −$11,008 to +$23,995;
  - **34 of 42 lost money.**
- The line's lease premium was asked on 28 of the 42 surveys; the median bonus was $508.

**Other channels checked in the code:**
- Land cannot be sold.
- `lease.release` refunds nothing.
- The bank does not count leases.
- A line raises the asking price of *unleased* land only; land already held gains nothing.

So land near a line can pay only by drilling it, which carries the full geological risk.

**Finding:** legitimate speculation, not a broken incentive. It is a high-variance bet: usually a loss, sometimes a large win. Nothing in it is repeatable or risk-free.

### 8f.2 Line visibility at normal map zoom
- **Before:** the line was a hairline double rule, easily lost among the survey lines and roads at county scale.
- **Now** (commit `cadca4c`), at every scale:
  - a banded pipe: ink rules, a paper core and joint ticks, unlike any road or the railroad;
  - dashed while it is being laid;
  - its reach shown as a tinted ring with a dotted edge;
  - a ringed dot at the field end;
  - labelled "pipe line" along it at county scale, and with the purchaser's name at field scale.
- **Verified on production:** iPhone 13 screenshot at the default zoom.
- **Known blemish:** on a short line near Beaumont, the rotated label can touch the town's lettering. It is left as is. The map has no general label-collision pass, and adding one is outside this closeout.

### 8f.3 Why every line was taken up within five years
**The question:** does the model's field economics drive this, or does the take-up rule fire too early (3,000 bbl a month, 3 slow months)?

**What was measured** at each take-up, from the truth (analysis only):
- the oil left in the tanks the line's reach draws on;
- the open flow those wells could still make;
- the month's runs.

**Counterfactual:** a much gentler keep rule (1,000 bbl a month, 6 slow months), set in the harness only.

| 79 lines (base rule) | Median | Interquartile range | Worst case |
|---|---|---|---|
| Days from opening to take-up | 256 | 199–315 | 533 |
| Oil left in the tanks in reach, as a share of the original | 1.6% | 0.5–3.2% | 14.7% |
| Open flow left in reach (bbl/day, all wells) | 29 | | 86 |
| The last month's runs (bbl) | 1,030 | | all below 3,000 |

**With the gentler rule:**
- Lines last a median of 411 days, and every one is still taken up within five years.
- They leave 0.3% of the oil.
- The company's five-year worth changes by:
  - median +$2;
  - mean +$74;
  - at most +$1,153;
  - never negative.

**Finding:** natural field economics, not an aggressive abandonment calibration.
- By the time a line is taken up, its wells have drawn down 85–99.5% of the oil in reach and flow a few dozen barrels a day between them.
- Lines go because the fields drain within about a year. The fields drain that fast because of the frozen reservoir model (open, a median strike well halves its tank in about 99 days; §0). M10 removed the old 150 bbl/day cap, which had masked this.
- The take-up parameters barely matter to the company. **No parameter change is recommended.**

**Observation only, not a proposal:** historical fields of the 1890s had long, low "stripper" tails that lasted years. The game's fields have almost none. That is a property of the frozen reservoir model, and of the passive-production concern below. It is noted for the Origins and later discussions.

### 8f.4 Decisions recorded from the combined M10 review
- Pipeline use is accepted as the economically dominant choice wherever a line is available. The meaningful decisions are lease selection, geography and field development, from which purchasers' infrastructure emerges. No pipeline-versus-wagon trade-off is to be manufactured.
- Research into purchaser-specific prices and contracts is deferred until a broader purchasing or market system warrants it.
- The documented provisional calibrations and historical abstractions are retained. No further economic tuning without evidence of a problem; the closeout found none.
- PLAYCRAFT's finding on passive production and accumulated wealth is accepted as the primary gameplay concern going forward. It is not addressed in M10.

### 8f.5 Closeout accepted; deferred decisions (recorded at the opening of the combined review)
- **PRs:** #25 and #26 are complete.
- **Land speculation** around purchasers' lines is legitimate gameplay, not an exploit (§8f.1).
- **Pipeline visibility** is resolved (§8f.2).
- **Deferred:** the minor map label overlap (a line's label touching town lettering).
- **Unchanged:** purchasers' abandonment parameters (`line.upkeepBblMonth` 3,000 and `line.slowMonthsToTakeUp` 3) (§8f.3).
- **Carried into the combined review:** reservoir depletion and the lack of meaningful long-term production tails.
  - A longer tail is a design hypothesis, not an approved change (`docs/COMBINED-REVIEW.md` §2).
- **Frozen:** M10 is closed and M11 is on hold. All gameplay systems, parameters, geology versions and golden hashes are frozen pending the combined review and the Origins discussion.

---

## 9. Decisions for the combined M10 review
1. **The connection decision is dominated.** Accept it as historical (producers ran to lines when they could), or research purchasers' posted prices and term contracts as a possible trade-off. No invented penalty either way.
2. **Purchaser criteria and the lease premium** are estimates and calibrations. Accept them as provisional, or tune them, with the evidence noted.
3. **The PLAYCRAFT findings** (§8e): production is watched rather than played after a line opens, and cash accumulates with little to spend it on. That points to M11's rigs and the Origins questions, not to M10.
4. **M11** waits on this review, as decided.

All four were decided in the combined review; see §8f.4. M11 is held until the Origins discussion as well.

---

## 10. Historical sources consulted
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

- **Stage 2 sources** (from search passages; primary hosts could not be fetched here):
  - **Fenneman,** *Oil Fields of the Texas-Louisiana Gulf Coastal Plain*, USGS Bulletin 282 (1906), on the flowing life of wells. [pubs.usgs.gov](https://pubs.usgs.gov/bul/0282/report.pdf)
  - **McSwain,** "Gushers, Reservoirs, Pipelines", *Cite* 79 (2009), on pit sizes and earthen storage contracts. [offcite.rice.edu](https://offcite.rice.edu/2009/08/Cite_79_GushersResPipelines_McSwain.pdf)
  - **Kennedy,** an economic history of the Gulf Coast industry (UNT thesis), on tank cars in 1902 and the 1903 line network. [digital.library.unt.edu](https://digital.library.unt.edu/ark:/67531/metadc662986/)
  - **TSHA,** "Corsicana Oilfield", on Cullinan's lines and tanks and on prices. [tshaonline.org](https://www.tshaonline.org/handbook/entries/corsicana-oilfield)
  - **Texas Historical Commission,** "Early Texas Oil Pipelines" (Guffey's 11-mile line). [atlas.thc.texas.gov](https://atlas.thc.texas.gov/Details/5245012672/print)
  - **Oil Well Supply catalogue (1892),** via ETHW, on tank sizes. [ethw.org](https://ethw.org/Petroleum_Storage_Tanks)
  - **Petroleum History Institute,** on teamsters. [petroleumhistory.org](https://www.petroleumhistory.org/OilHistory/pages/Pipelines/teamsters.html)
  - **Nautilus,** "How the Oil Pipeline Began", on mud, loads and rates. [nautil.us](https://nautil.us/how-the-oil-pipeline-began-236686)
  - ***American Heritage*,** "Gusher at Spindletop" (1958), on shutting in and fire. [americanheritage.com](https://www.americanheritage.com/gusher-spindletop)
  - **AOGHS,** "Ending Oil Gushers" and Batson fires. [aoghs.org](https://aoghs.org/technology/end-of-gushers/)

## Appendix: reproducing Stage 1 and 2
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
- **Stage 2:**
  - the corrected fields: the same extraction, written to `fixed/`;
  - `tools/analysis/reach.harness.ts`: oil within reach, per world;
  - `phantom-probe` and `phantom-golden`: the fix's own evidence;
  - the model's `VARIANTS="base|terminal: haulFixed=0.109|…"`.
- **None of these run in CI,** and none changes the game.
