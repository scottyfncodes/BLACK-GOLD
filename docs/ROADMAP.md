# BLACK GOLD: from First Oil to Industrial Expansion

> **Status: proposed, for review. Nothing here is authorised for implementation.**
> **Update (after M10):** M10 is closed (`M10-PLAN.md` §8f). The combined game-design review, *what a company becomes*, is open in `COMBINED-REVIEW.md`, and Origins follows it. M11 is on hold and will be rescoped by that review.
> Written after M9b. It assesses BLACK GOLD as a game rather than only as a simulation, and proposes how the 1890s become the foundation of the industrial journey rather than the whole of it. Evidence is cited from the measured findings in `DESIGN.md` §8.

---

## 1. Where the game stands, as a game

### What works, and must be kept
- **The information game.** Truth exists apart from the player; what the company knows is evidence, readings and hearsay, each told for what it is. The bailer's calls, the driller's counsel, the case for a rise and the geologist's readings make a strike feel *earned*, and a dry hole leaves something behind. Nothing else in the genre does this, and it scales across eras: every future instrument is a better way to narrow the same gap.
- **The driller as a person.** His temperament, record, counsel and occasional wrong judgement are the first attachment the player forms. He is also the template for delegation later.
- **A world that responds.** The Rush makes a strike public, and the rule of capture is felt in the company's own barrels.
- **The plate.** The period voice and the cartographic presentation are distinctive and should never be traded for dashboards.

### What does not yet work

1. **Most campaigns end before the company exists.**
   - Measured (M7 harness, geology version 3): a disciplined, evidence-reading player brings in a producing well within three years in **17%** of worlds; an informed one in **12%**.
   - The slice's own success criterion is to *finance a second well within 60–90 minutes*. The original plan started the company with about $4,000; it starts with $1,500.
   - Failure that is earned is good. But a progression game whose second act is reached by one player in six has hidden its best ideas behind its hardest test. This is the most important finding here, and it is a question for the planned historical economy review, not for difficulty sliders.
2. **Success does not change what the player can do.**
   - After first oil the verbs are the same as before: lease, walk, ask, drill one hole at a time.
   - Money accumulates (about $29,000 by year five) with little to spend it on: one rig, idle for want of a prospect about 1,600 of 1,825 days.
   - The company grows a bank balance, not capability.
3. **Production asks nothing of the player.** A producing well is a number. Teamsters haul up to 150 bbl a day per well at a fixed cost, so storage, transport, marketing and the field's infrastructure (the heart of how an oil company was built) are absent.
4. **Exploration after discovery is sophisticated repetition.**
   - M9a, M9a.1 and M9b each deepened the reading of the ground.
   - Their combined measured economic effect is near zero (the reader against M9.0's explorer: within noise; the logs: −$81).
   - They add judgement and story, which is worth a great deal, but more of the same will not change the arc.
5. **The reasoning lives in prose.**
   - The case for a rise, hole accounts and the geologist's readings are well written but long, especially on a phone.
   - The plate should carry more of it: what the company believes is drawn on the map and section, with the prose one tap away. Done well, that is the art direction's own rule ("certainty is drawn the way geologists drew it").
6. **Errands are serial.** Asking ten settlers is ten errands. That is right for a man on a horse in the first month, and tedious for a company in its fifth year. It is the first sign that delegation must grow with the company.

### Anticipation, tension, satisfaction, attachment
- **Anticipation:** strong while drilling (each bail is a draw from the ground).
- **Tension:** strong while the money runs down.
- **Satisfaction:** a single spike at first oil, then flat.
- **Attachment:** the driller, the company's name on its wells, the map filling in with its own red ink.

What is missing is a **second arc of tension**: the problems of *having* oil. Too much of it, nowhere to put it, a price that falls as the field floods the market, neighbours draining the pool. These are the problems that made oil companies, not drillers, and history supplies them without invention.

### Where realism pays, and where it no longer does
| Realism that pays | Realism with diminishing returns now |
|---|---|
| Truth and knowledge; evidence told for what it is | Further refinement of Era I geological readings (measured: near-zero economic effect, rising text) |
| Running sand and casing: the cable tool's real limit, and the reason rotary came (11% of explorer holes once stalled in it) | Finer counsel taxonomies |
| The rule of capture, shared reservoirs, the Rush | More fieldwork errand types |
| Money as cash flow, credit against production | Precision in provisional prices (until the economy review) |
| (Not built) oil above ground: storage, hauling, pipelines, waste and fire | |

**Recommendation:** freeze Era I geology at M9b. Geological depth returns in Era II with new instruments (electric logs, structure contour maps, early seismic), where it changes the verbs.

---

## 2. Progression without contrivance

The player should move from the rig floor to the field to the company because the **work changes**, as it did historically:
- **One well:** the player drills it, reads the bailer, hears the driller.
- **A field:** the player plans holes, tanks, hauling and leases, while drillers drill under standing orders. The plate becomes map-led (ART-DIRECTION §2).
- **A company:** the player allocates capital across fields, rigs and pipelines, and intervenes only where it matters (DESIGN.md R2: *intervention, not operation*).
- **A new technology:** the rotary rig and mud arrive as equipment with new verbs, risks and costs, never as a percentage.

No gates, no upgrades for their own sake, no manufactured crises. Every step must be something the company *can* now do because it has the money, the opportunity or the equipment, and *wants* to do because geology and economics reward it.

---

## 3. Proposed milestone sequence

Each milestone ships alone through the established workflow (matched worlds, regressions, documentation, PR, production). Each step is measured before the next is designed in detail.

### M10.0: The first hour (review, then a small build)
- **Problem:** five in six careful players never reach the company game.
- **Work:**
  - The historical economy review already pending: what a wildcatter's syndicate had in 1890–1901, what wells cost, what a lease cost.
  - A PLAYCRAFT/PIXELCRAFT pass on the first hour.
  - Compress the prose into the plate where the art direction asks it.
- **A likely outcome:** a choice of backing at the start, as historically real. A lone wildcatter with his own purse, or a syndicate with more capital that takes a share. Economic, not a difficulty setting.
- **Acceptance:** measured survival and time-to-first-oil bands agreed in advance, without tuning the geology.

### M10: Oil above ground
- **Problem:** production asks nothing; capital has nowhere to go; development lacks consequence.
- **Work:**
  - Replace the per-well hauling cap with a field-level hauling market: teamsters at a price that rises with demand, and wagons a day.
  - Earthen pits: cheap; they lose oil to seepage and evaporation, and burn when lightning or a careless match finds them. Odds come from exposure, not script.
  - Wooden and iron tankage: capital that holds what the teams cannot carry.
  - A pipeline to the railhead: large capital, with lower cost per barrel and more capacity.
  - The field plate: a map-led view of the company's wells, tanks and lines.
- **Why first:**
  - It is the second arc of tension.
  - It makes development of a proven field rewarding in a new way.
  - It gives capital a productive use that compounds.
  - It is the first change of the player's *perspective*: from the hole to the field.
- **Acceptance:**
  - Matched worlds show storage and transport decisions change outcomes materially, both ways.
  - Passive play stays viable.
  - No crisis without a physical cause.

### M11: The company's rigs
- **Gate:** reconsidered only when credible opportunities exceed one rig (DESIGN.md §9). M10 should create that pressure on a proven field: offsets racing the Rush for a shared pool, now with somewhere to put the oil.
- **Work:**
  - A second and third rig, new or used, with a real difference between them.
  - Crews kept on payroll or released.
  - Drillers working under standing orders.
  - The rig's interrupts routed to the player (*intervention, not operation*).
- **Acceptance:** measured rig utilisation shows the second rig earns its keep in some worlds and not others.

### M12: The rotary (1901)
- **History:** at Spindletop the rotary rig and drilling mud got through the running sands that defeated the cable tool. The model already contains the cable tool's measured failure (stalled holes in running sand).
- **Work:** rotary as equipment: a different rig, crew skill and mud, with its own failures. The Era II instruments begin from here.
- **Acceptance:** cable and rotary each remain the right choice somewhere.

### M13: Price and the market
- Revisit the decision to keep annual EIA prices once the company's own fields can flood the regional market, as Spindletop did in 1901.
- Buyers, contracts and pipelines as a business.

### M14: Rivals
- Operator companies replacing the Rush: leasing, drilling, competing, and later bought or buying.

---

## 4. Recommendation: the single highest-value next implementation

**M10, oil above ground.** It turns first oil from an ending into a beginning. It gives the company something to *build* that the player can see on the plate. It makes development and capital allocation matter without a single invented rule. And it is the foundation that multiple rigs, the market and rivals all stand on.

**The single most important decision alongside it** is M10.0's question: whether the first hour is too lethal for the game we now want to make. I would not let it wait behind M10. A review costs little, and every later milestone is wasted on players who never reach it.
