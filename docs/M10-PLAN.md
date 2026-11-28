# M10, Oil Above Ground, and M10.0, the First Hour: plans for review

> **Status: plans for review. Nothing here is implemented.** M10 and the M10.0 investigation are approved in scope. Any material change to the starting economy needs separate approval.
> Wildcatter → Producer → Industrialist → Oil Baron. First oil should begin a new loop, not end the old one.

---

## 0. Where the economy stands (inspected, not assumed)

- **Every producing well is held to the wagons.**
  - A well's opening flow is 220 + 1,600 × the dome's fill: at least **540 bbl a day** for any charged trap.
  - The teamsters carry **150 bbl a day per well**, at a flat **20¢ a barrel** (`company/production.ts`), wherever the well is.
  - So for most of a well's life it could flow three to twelve times what is sold, and the reservoir drains at the hauling rate.
  - The decision space M10 needs already exists in the simulation. What is missing is the player's say over it.
- **Revenue is one line:** each month, the oil sold at the year's railhead price, less hauling and royalty. Nothing is stored, lost or waiting; production, transport and realised revenue are one number.
- **Distance does not matter yet.** The map has Beaumont and the railroad, but a well far out on the prairie pays the same 20¢ as one beside the tracks.
- **Other operators' oil** (the Rush) is drawn from the same tanks but does not share any road, wagon or market with the company's.
- **Starting purse:** $1,500 plus a used rig (`STARTING_CASH`). The original slice planned about $4,000 and a small line of credit (DESIGN.md §5).
- **The first hour** (M7 harness, geology version 3): within three years, production in **17%** of disciplined campaigns and **12%** of informed ones.

---

## 1. Shared dependencies, and how the two pieces of work fit

| Shared dependency | Used by M10 | Used by M10.0 | How it is handled |
|---|---|---|---|
| **One table of period economics** (prices, wages, teams, tanks, pipe, land) | Hauling, storage and pipeline costs | Starting capital, what a well costs, what a backer expects | A single `content/economy1890.ts` with every figure, its source and its confidence. Both pieces of work read it; neither hard-codes a number. This is the guard against conflicting economic assumptions. |
| **The historical economy review** (pending since M7) | Sets those costs | Sets the starting capital and financing terms | Done first, as the opening of M10.0, before either piece of work commits a number. |
| **Matched-world harnesses** | Post-discovery strategies with infrastructure (new `m10.harness.ts`) | Starting variants on the M7 harness (an analysis switch, never a game change) | Shared seeds, so every comparison is paired. |
| **Save schema 10** | The field's infrastructure | The company's origin, if approved later | **One** migration, designed with room for both. |
| **The plate at field scale** | Wells, pits, tanks, roads and lines drawn on the map | Rise status and readings drawn on the map instead of prose | One drawing vocabulary for the company's works and its knowledge (ART-DIRECTION §1–2). |

**Sequence:**
1. **A, together (no game change):**
   - M10.0 research and modelling;
   - the economics table, with sources;
   - M10 design spikes on hauling and storage in the harness.

   Ends in a review: one numbers table, and the starting-economy recommendation for your decision.
2. **B, M10a, the oil's way to market (simulation):**
   - field-wide hauling;
   - pits and tanks;
   - losses and fire;
   - production, stored, hauled, lost and sold as separate figures;
   - schema 10.

   Measured on matched worlds before any UI polish.
3. **C, M10b, the pipeline and the field view:**
   - the pipeline;
   - the map-led field operations plate;
   - infrastructure drawn on the map.

   Ships through the full workflow.
4. **D, M10.0 decisions:** if approved, the origins (and any starting-capital change) as their own milestone, on the same schema.

M10.0 must not hold M10 up. M10 uses the economics table as soon as A delivers it, whatever is decided about origins.

---

## 2. M10.0, the first hour: investigation plan

### 2.1 Questions and method
| Question | Method | Deliverable |
|---|---|---|
| What did a Gulf Coast wildcatter or syndicate actually have in 1890–1901? | Sources: TSHA *Handbook of Texas* (Spindletop, Gladys City, Guffey, Corsicana), Lamar University's Spindletop–Gladys City records, AOGHS, USGS bulletins (Corsicana, 1918; the Gulf Coast, 1906), period trade journals. | An evidence table: each figure with its source and a confidence (documented, indicated, or a provisional judgement). |
| $4,000 vs $1,500 | The M7 harness with a starting-capital switch (analysis only): $1,500, $2,500, $4,000, $6,000. | Survival, time to first production, ability to finance a second well, and bankruptcy, per profile, paired. |
| Independent vs syndicate | Model both as ownership and obligation, not difficulty (§2.3). Run them in the harness as two scripted companies on the same worlds. | Who survives, who profits, and what each gives up. |
| A third origin: an interest in a marginal producing property? | Historical check: was there production to buy into in Jefferson County in 1890? | A yes, no or defer, with evidence. |
| Bankruptcy, decisions, time | Harness counts: decisions offered per in-game month in the first year, days to first spud, months to production, money at first strike. | A first-hour profile, before and after any proposal. |
| Mobile readability | PIXELCRAFT audit at iPhone 13 and 17 on the field notes, a rise's case, a hole's account and the logs. Measure words per screen. | A list of the prose that should become drawing, ranked, with proposed visual encodings. |

### 2.2 Historical assumptions so far (to be completed in A)
- **Lucas, not syndicates, drilled Spindletop's first holes:** Anthony Lucas leased from the Gladys City company in 1899 and drilled a first well to 575 ft before his money ran out. Guffey and Galey's backing brought in the Hamill brothers from Corsicana, and the 1901 well. (Lamar University; TSHA.) *Documented.* The independent who runs out of money, and the syndicate that does not, are both historical.
- **Gladys City Oil, Gas and Manufacturing Company** was formed in August 1892 by Higgins with Beaumont backers (O'Brien, Carroll, Lanier) and leased about 2,700 acres. *Documented.* Its capitalisation, and the size of the Mellon money behind Guffey, are **not yet found**.
- **There was no commercial production in Jefferson County in 1890:** Spindletop came in January 1901. A *marginal producing property* origin is therefore doubtful on this map in 1890. It is credible at Corsicana after 1895, or anywhere after 1901. **Provisional answer: defer**, unless the research finds small producing wells near Sour Lake in the 1890s.
- **The original $4,000** (DESIGN.md §5) was a design estimate, not a sourced figure. **$1,500** came from M2's balance work. Neither is yet sourced. The review must source it.

### 2.3 Origins, as ownership and obligation (for design discussion, not approved)
- **The independent wildcatter.** His own purse (about the current figure), the used rig, 100% of whatever he finds. Risk is his alone. Failure is the end of him.
- **The syndicate's man.** More capital (on the order of the original $4,000, pending sources) from Beaumont backers.
  - In return the backers own a share of the company: a fixed share of every barrel's net, for as long as it produces.
  - They expect a well to be started within a set time and a report each quarter.
  - Failing that, they can call in their money and the remaining capital.
  - If a well strikes, they share the field for good. That is a real trade: survival now against wealth later. It is not a difficulty setting.
- **(Deferred) the small producer's interest:** buying into an existing lease with a little production. Revisit when the map has production to buy, after 1901 or at Corsicana.

### 2.4 M10.0 acceptance criteria (for the investigation)
- **Sources:** every economic figure in `economy1890.ts` has a source and a confidence; anything provisional says so.
- **Paired measurements across 240 worlds and four profiles,** for each starting variant and origin:
  - bankruptcy;
  - time to first production;
  - the share of companies able to finance a second well;
  - decisions offered in the first year.
- **The recommendation** names the trade each origin makes, and is checked against *no change to discovery rates and no weakening of the geology*.
- **A mobile readability audit,** with numbers, and a ranked list of prose-to-drawing changes.
- **No game change** without your approval.

---

## 3. M10, oil above ground: implementation plan

### 3.1 The model (simulation)
**A field** is the company's producing wells near each other (within about 2 km) and everything that serves them. All of the following is public, drawn on the map, and on the books.
1. **Wells.** Each produces up to its *potential* (its tank, as now), or less if the company **pinches it in** (chokes it).
   - A pinched well keeps its oil in the ground, where a neighbour's well can draw it. That is the rule of capture, felt.
   - Oil a well makes beyond what the field can take away must go somewhere; otherwise the well must be pinched.
2. **Hauling, field-wide.** Teamsters with wagons, shared by every operator in the field, company and Rush alike.
   - Capacity is wagons × trips a day × barrels a wagon. Trips fall with distance to the railhead.
   - The price per barrel is a market:
     - it rises with distance and when demand outruns the teams;
     - more teams come when the demand persists;
     - they leave when it falls.
   - Today's flat 150 bbl a well is replaced. Distance from the railroad starts to matter.
3. **Earthen pits.** Cheap to dig, quick, and large.
   - Losses, historically 8–10% in the first year, then 3–5% a year, to seepage, evaporation and emulsion.
   - Fire, an exposure from lightning and accident on open oil, rising with the oil held and the season, drawn from the world's keyed random stream as any hazard is. Fires were "commonplace" and spread from tank to tank.
4. **Tanks.**
   - **Wooden** (about 250–1,200 bbl): modest cost, small losses.
   - **Iron** (about 15,000–35,000 bbl): large capital, very small losses, and they last.

   Stored oil is the company's, valued at the year's price, unsold, and at risk.
5. **The pipeline.** From a field to the railhead, with capacity and a construction time.
   - Capital scales with length, so far fields pay more and gain more.
   - It carries the company's oil at a fraction of the wagon price.
   - (Carrying other operators' oil for a tariff is deferred: that is a transport business, M13.)
6. **Revenue, made distinct.** Each month, on the books and in the field view, separately:
   - produced;
   - taken to storage;
   - hauled or piped;
   - lost (by cause);
   - sold at the railhead.

   The cost of moving a barrel and the realised price at the well are explicit.
7. **Annual prices stay** (as decided). Storage therefore does not trade within a year, but oil held from a 51¢ year into a $1.09 year is a legitimate, risky decision (1893–1895). It is not added; it is what annual prices imply.

**Nothing scripted:** no crisis without a physical cause, no unlocks. Every structure is buildable as soon as the company can pay for it and has a field to serve.

### 3.2 The view (UI)
- **The field plate:** at field scale the map leads (ART-DIRECTION §2). The company's works are engraved in its red:
  - wells;
  - pits (hatched earthworks);
  - tanks (circles, sized by capacity);
  - roads in use;
  - the pipeline (a double line to the railhead).

  The industrial landscape grows on the map as the company does.
- **A field index** in the plate's margin, in the same type: wells and their rates; stored, hauled, lost and sold this month; the realised price per barrel.
- **Few verbs, each a real decision:**
  - dig a pit;
  - raise a tank;
  - contract teams;
  - lay a line;
  - pinch a well in or open it up.

  No upkeep clicks: contracts and settings stand until changed. Interrupts only when something physical happens (a fire, a pit full, teams leaving).
- **Mobile first:** tap a work on the map to see and change it. Every figure is one tap from its source.

### 3.3 Compatibility and regressions
- **Before first production, nothing changes:** the M7 harness must reproduce every campaign without a strike exactly.
- **Saved campaigns with producers** move to schema 10 with a standing contract that reproduces today's arrangement: teams for 150 bbl a day per well at 20¢, and no storage. They play as before until the player changes something. A test pins that.
- **Golden runs:** the ten-year run has no strike, so it should be unchanged by the economy (any change is documented). The field run is re-pinned on purpose. Determinism under slicing and save/load mid-month is extended to stored oil, pits and contracts.
- **Geology** stays frozen and its regression coverage stays as it is.

### 3.4 M10 acceptance criteria (proposed, fixed before implementation)
1. **Meaningful decisions** (matched worlds, post-discovery, five years). Strategies:
   - passive (teams only, pinch to the teams);
   - pits;
   - tanks;
   - pipeline;
   - combined;
   - plus "no Rush".

   It passes if:
   - no strategy is best in more than 60% of worlds;
   - each of pits, tanks and the pipeline is the best in at least 10%;
   - the best choice depends measurably on what the player can see: the field's flow, its distance from the railroad, and the Rush near it.
2. **Productive use for accumulated capital:** in strike worlds, at least half of the year-three idle capital can be put into infrastructure at a positive median return in some worlds, and a negative one in others. Capital at year five is reported with effect sizes, spreads and downside, never tuned to a target.
3. **Passive stays viable:** passive companies with a strike remain solvent. Their year-five capital is reported against M9b's, with the change explained, not hidden.
4. **Real hazards, honestly:** losses and fires occur only where oil is held in the open. Their frequency is reported against the historical figures (first-year pit losses near 8–10%).
5. **Production, storage, transport and revenue** reconcile on the books to the barrel (a test).
6. **Few clicks:** after a field is set up, a year of play asks for no more than a handful of decisions unless the player wants more. Measured as player commands per in-game year in the harness.
7. **Visual:**
   - every work is drawn on the map;
   - PIXELCRAFT at iPhone 13 and 17 shows no new overflow or touch-target failures;
   - load stays under 2 s;
   - the bundle stays within budget.
8. **History:** every cost and rate comes from `economy1890.ts`, with its source and confidence.

---

## 4. Unresolved design questions (need your decision)
1. **Saved campaigns with producers:** move them to the new economy with a standing contract that reproduces today's (recommended), or keep them on the old rule by an economy version, as the geology was kept? The second is stricter, but it doubles the code for little gain.
2. **Pinching in wells:** allow the player to choke a well below what it can flow (recommended: it makes the rule of capture a choice), or keep wells always fully open, with the excess forced into storage or lost?
3. **Rush wells** share the field's teams (approved). Should they also dig pits? Simplest: they pinch to whatever teams they get. That makes their production, and their draw on shared tanks, respond to the market.
4. **Fire:** a provisional, exposure-based frequency until a period source is found (none found yet). Acceptable as provisional and labelled?
5. **Pipeline costs:** no 1890s per-mile figure found yet (one indicative later figure: 65 miles of 6-inch line for $1 million). It stays provisional until the economy review finds a source. Should M10b wait for it, or ship provisional?
6. **Origins:** is the syndicate's trade (capital now for a perpetual share and obligations) the kind of difference you want? The third origin, a producing interest, is provisionally deferred for want of 1890 production in the county.

## 5. Historical sources consulted so far
- Barrett, *A History of Crude Oil Earthen Storage in Southeast Texas*, GCAGS (2008) (abstract): pit capacities of 25,000–350,000+ bbl; 18.8 million bbl of earthen storage by 1904; losses of 8–10% in the first year, then 3–5%; leakage, evaporation, fire. [searchanddiscovery.com](https://www.searchanddiscovery.com/abstracts/html/2008/gcags/abstracts/barrett.htm)
- PHMSA, *Early Days in the Oil Industry*: early wooden tanks about 1,200 bbl; wrought-iron tanks about 15,000 bbl. [primis.phmsa.dot.gov](https://primis.phmsa.dot.gov/stakeholder-comms/earlydays)
- Petroleum History Institute: tanks up to 35,000 bbl by the 1880s–1900s. [petroleumhistory.org](https://petroleumhistory.org/OilHistory/pages/trucks/storage.html)
- Van Syckel's 1865 pipeline at about $1 a barrel against teamsters' $3–5 for long hauls, and about 50¢ for short ones. [petroleumhistory.org](https://petroleumhistory.org/OilHistory/pages/Pipelines/van_syckel.html); [NPR, 2015](https://www.npr.org/2015/02/24/388729919/even-pickaxes-couldnt-stop-the-nations-first-oil-pipeline)
- Corsicana: Cullinan's 1897–98 contract for 150,000 bbl at 50¢, with gathering lines and tanks; the price rose to $1.10 by 1900. [TSHA](https://webarchive.library.unt.edu/web/20141206014205/http://www.tshaonline.org/handbook/online/articles/doc03)
- Spindletop: Gladys City (1892), Lucas's 1899 lease and first well, Guffey and Galey, the Hamill brothers; the 1901 price collapse to about 3¢ a barrel. [Lamar University](https://lamar.edu/spindletop-gladys-city/spindletop-history/index.html); [TSHA](https://webarchive.library.unt.edu/web/20141113221107/http://www.tshaonline.org/handbook/online/articles/dos03); [Texas State Library](https://www.tsl.texas.gov/exhibits/railroad/oil/page2.html)
- A Texas mineral industry survey with an indicative later pipeline cost. [UW Digital Collections](https://search.library.wisc.edu/digital/A5MPO3EVCWUTUL8X/text/ANK64TTVFNOSF68T)
