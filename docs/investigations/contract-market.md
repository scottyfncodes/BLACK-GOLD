# Investigation: a minimum viable two-sided contract-drilling market

> **Status: read-only investigation; decisions recorded in §10.** The architecture and proposed build sequence are in `contract-market-plan.md`.
> - Nothing here is implemented, approved or balanced. No simulation was run.
> - Every gameplay system, parameter, geology version and golden hash stays frozen.
> - **Context:** `ORIGINS.md` (PROPOSED / UNDER REVIEW) and `COMBINED-REVIEW.md`.

**Labels used throughout:**
- **[CODE]** verified code behaviour, cited by file and line, as the code stands at this investigation.
- **[HIST]** historical evidence, with standing and confidence as in `M10-PLAN.md` §5.
- **[HYP]** a design hypothesis, not settled.
- **[OPEN]** an unresolved question.

**The question:** what is the least the simulation must gain for drilling to be bought and sold?
- The Driller sells drilling and the Wildcatter buys it.
- Under the proposed Rule 5, the market must exist independently of the player.
- Under the proposed Rule 6, its counterparties must have finite capital, equipment, capacity and obligations.

---

## 0. Summary
1. **What exists.** Most of the mechanics already exist:
   - the drilling engine;
   - its failures and their costs;
   - drillers' hidden ability and its generator;
   - a ledger that tags every drilling cost to its well;
   - a public Rush of rival wells.
2. **What is missing.** Two things, which are the market itself:
   - **finite rigs**, held by named contractors;
   - **clients with finite capital** who need holes drilled.
3. **The unavoidable dependency on M14.** Rival wells must stop materialising without a rig. If the Rush's wells do not consume rig capacity, the only buyer or seller of drilling is the player, and Rule 5 fails.
4. **The minimum is small.**
   - Two contract forms only: by the foot and by the day. Both are documented for the period in Pennsylvania, and their split of risk maps directly onto the existing failure costs.
   - No negotiation: prices are read from public facts.
   - Drilling for a share of the oil (a farm-out) is documented at Corsicana in 1894. It waits for the shared ownership ("interests") mechanic.
5. **The main risks.**
   - **Guaranteed profit** from steady demand. Prevented only if demand is finite and competed for, and if footage contracts carry real failure risk.
   - **Information arbitrage** from what a contractor's crew sees in a client's hole. That is a design decision, not a bug.

---

## 1. What existing systems can be reused?

| System | What it does today [CODE] | Reuse in a contract market |
|---|---|---|
| **The drilling engine** (`systems/rig.ts`, `rig.tick` etc.) | Drills one hole tick by tick: feed, bail, dress, case, drive, fish, swage, pull and abandon, with physical failures and the crew's observations | Unchanged. The player drills a hole whoever owns it: as contractor on a client's hole, or as operator directing a hired rig |
| **Failure costs, tagged by well** | Every drilling cost is posted to the ledger with its `wellId`: derrick $350 (`rig.ts:1444`), rig time accrued per tick at the day rate and entered daily (`rig.ts:1412`, `1349`), casing (`rig.ts:769`), fishing $60 (`rig.ts:236`), swaging (`rig.ts:229`), drive pipe, pulling | Allocation by contract is a re-posting of the same entries to the party the terms name (§4). No new failure system is needed |
| **Day rate** | Crew $9 a day plus the driller's wage (`company/crew.ts:118`, `115`) | A contractor's cost floor. The rig's own costs are not in it today (no wear) |
| **Drillers' hidden ability** | A pure function of seed and id. Hired men are drawn from 0.15–0.95. Sealed by lint (`hidden/drillers.ts:26-33`) | A contractor's driller is generated the same way. Hiring a contractor means hiring a man of unknown worth, whose public record and remarks are the only guide (`crew.ts:25`, `30-46`) |
| **Rival wells** | Spudded from public excitement; drilled cheaply, without a rig: outcome and depth drawn from three uniforms (`purse`, `luck`, `lost`); depth by "purse" (`hidden/rivals.ts:11-34`; `rig.ts:1225-1250`) | These wells become *demand*. Each needs a rig, and its "purse" becomes a client's finite capital (§3) |
| **Rush excitement** | Rises with strikes, fades over about 240 days, and is cooled by dry holes nearby (`rush/decide.ts:16-60`). It is **zero before any strike** | A demand cycle that exists independently of the player: contractors boom with a field and starve as it cools |
| **News** | Spuds, strikes, dry holes, shipments and lines are made public (`knowledge/types.ts`) | Contractors' and clients' decisions read only public facts, as rivals do now |
| **Recovery paths** | "Is there a way forward?" The fixed contract offer is one path (`company/recovery.ts:13-60`) | Contract work becomes a market offer, not a lifeline. The bankruptcy logic must still find every real path (§6) |
| **Bank** | Credit = 0.2 × the rig's book value + oil collateral (`bank.ts:61-75`) | Unchanged. A rig on contract is still collateral |

**What exists but is replaced** [CODE]:
- `company.contract` is a fixed abstraction: 30 days, $150 up front and $400 at the end (`recovery.ts:13-19`; `rig.ts:1521-1534`).
- It is offered only when the company cannot afford its own well (`recovery.ts:59-60`).
- It has no client, no hole, no risk, and no effect on anyone else.
- Under Rule 5 it is exactly the kind of opportunity created for the player's need. It would be retired, not elaborated.

---

## 2. What is the minimum new economic state?

[HYP] The guiding test: every new quantity is **conserved where it flows**.
- Money paid comes out of someone's finite capital.
- A rig is in one place, at one job, at a time.
- Days are occupied.
- An abstraction that fails this test is not added.

| State | Fields (conceptual) | Why it is unavoidable |
|---|---|---|
| **Contractor** (NPC, or the player) | Name; one rig (owned, at a location, busy until); a driller (id, generated as now); cash (finite); the terms it asks | Finite rig capacity is the market. A contractor with no money cannot outlast a dry spell, which is the source of its risk |
| **Client venture** (NPC demand) | Operator name (as now); site and target depth; **capital** (finite; replaces the "purse" draw); obligations to pay | Demand must have money behind it. A client who runs out of money cannot pay, which is the contractor's risk |
| **Contract** | Parties; form (footage or day); price; who furnishes casing; target depth; start; payments made; status | The terms decide who pays which of the existing costs (§4) |
| **The player's well, owned or contracted** | `Well` gains its operator and its contract | One engine drills both cases |

**Not in the minimum** [HYP], each deferred with its reason:
- **Negotiation:** prices are read from public facts and costs.
- **Contractor reputation scores:** the drillers' records already exist.
- **Rig condition:** that is H-E1.
- **Farm-outs:** these need the ownership mechanic.
- **Rivals' production accounts:** these are M14.
- **More than one company rig:** that is M11.

**[OPEN]** Does the player's own Driller company hold several contracts at once? No: one rig only (M11 is held). The minimum market works with one player rig and a handful of NPC rigs.

---

## 3. Which M14 dependencies are genuinely unavoidable?

**Unavoidable** (without these, Rule 5 fails):
1. **Rival wells consume rig capacity.**
   - Today a rival well is spudded with no rig at all [CODE: `rig.ts:1241-1247`].
   - If NPC operators keep drilling without rigs, contractors have no customers but the player, and the player's rig competes with nothing.
   - **Minimum:** a rival venture waits for a rig from the market (an NPC contractor's or the player's) and pays for it.
2. **Clients have finite capital.**
   - Today a rival well's "purse" is a uniform draw that only sets how deep it can afford to go [CODE: `hidden/rivals.ts:21-22`].
   - That draw becomes a sum of money the venture holds and spends, out of which a contractor is paid, and which can run out.
   - **Note:** "purse" lives in `sim/hidden`. As capital it would be public-side company state, and moving it is a lint-boundary decision.
3. **Demand before any strike.**
   - Excitement is zero until a strike [CODE: `rush/decide.ts:66-71`, `chooseSite` returns null without one].
   - Historically, Jefferson County had a client before any strike: the Gladys City syndicate (1892–93) hired a water-well contractor on the strength of surface signs [HIST: §7].
   - A minimum source of demand drawn from public surface evidence (the printed hills) is needed, or the 1890 scenario has no market until the player strikes.
   - Water-well demand from towns and railroads is the other candidate, and is unresearched [OPEN].

**Avoidable** (defer to M14):
- rival companies' full ledgers;
- their production economics, leasing markets and strategies;
- rival credit;
- inter-company reputation.

**Venture ends as company ends** [HYP]: a client venture is economically constrained (Rule 6) without being a full company. It has capital, a site, a need and obligations, and it ends when its hole does.

---

## 4. How would contracts allocate costs and risks, using the existing systems?

[HIST] **Documented contract forms:**
- **Footage:** $1.00/ft (1877–78), $0.60 (1886–88) and $0.45 (1897–98), western Pennsylvania (NBER 1966; VERIFIED).
- **The drillers' union scale, 1888:** 50–60¢/ft in the old districts, plus "reaming down … to shut off salt-water, 40 cents per foot" and "use of machinery … 10 cents per foot" (USGS *Mineral Resources* 1888; VERIFIED).
- **Drilling to a depth:** the Hamills drilled the Lucas well under contract to 1,200 ft (DOCUMENTED; rate not found).
- **Drilling for a share:** a half interest in leases in exchange for drilling five wells at Galey's expense, Corsicana, 1894 (DOCUMENTED).
- **Day work in the 1890s:** **not found** [OPEN].

[HYP] The allocation maps onto costs the engine already posts, tagged by well:

| Cost the engine already produces [CODE] | Footage contract (contractor bears hole risk) | Day contract (operator bears hole risk) |
|---|---|---|
| Rig time, including waiting on stuck tools | Contractor | Operator, at the contract day rate |
| Derrick ($350) | Contractor, or an agreed charge | Operator |
| Fishing and swaging jobs | Contractor | Operator |
| A lost or abandoned hole | Contractor: no footage paid beyond the agreed point | Operator: the days are paid regardless |
| Casing and drive pipe | Operator furnishes (period practice to confirm [OPEN]); the 1888 scale paid reaming extra | Operator |
| Pulling casing from a dead hole | Per agreement [OPEN] | Operator |
| Footage made | Paid per foot | Not a payment unit |

**Consequences:**
- **Footage puts the existing failure systems on the contractor.** A contractor drilling by the foot through quicksand pays for the fishing jobs, the stuck days and the collapsed pipe out of a fixed price per foot. That is the risk Rule 4 of the review asks for, and it comes from the simulation, not from a penalty.
- **The driller's quality is priced in.** Under footage, a careless contractor's driller costs the contractor. Under day work, he costs the client. Hiring a contractor means judging his man by his record, which is an existing system.
- **Decisions stay the operator's under both forms** [HYP]. Historically the operator directed where and how deep; Lucas directed the Hamills.
  - Who decides to case, fish or quit is the operator's call.
  - Who pays for it is the contract's.
  - **Conflict to resolve** [OPEN]: under footage, the contractor's driller may *advise* against a costly fishing job the operator wants, which is a natural use of the existing counsel system.

---

## 5. How could demand arise independently of the player?

[HYP] Each source is driven by counterparties' needs and money, and none responds to the player's distress.

1. **Rush ventures** (exists, converted):
   - Operators drawn by public strikes need rigs.
   - Demand rises with excitement and cools with dry holes [CODE: `rush/decide.ts`].
   - A contractor booms with a field and starves when it cools.
   - The player's own strike raises demand for every rig in the county. That is legitimate: the Hamills prospered that way.
2. **Pre-strike syndicates** (new, minimal):
   - Ventures form, rarely, on public surface evidence (the printed hills), as Gladys City did. Each has finite capital, drills, and stops when its money runs out.
   - **Rate:** historically there was about one such venture in a decade near Beaumont. If that rate is kept, there is almost no pre-strike market, so a Driller in 1890 has little contract work. That would be a scenario property, not a defect.
3. **Water wells** (unresearched):
   - Towns, railroads, ranches and rice farms. Corsicana's 1894 discovery came from a city water contract [HIST].
   - **Risk:** modelled as a steady exogenous stream, this becomes the guaranteed safe loop (§6). It is admissible only if finite, local and evidenced.

**[OPEN]** Do NPC contractors enter and leave the county with demand? Historically, rigs came by rail; the Hamills shipped theirs from Corsicana. A finite pool that grows with excitement, after a delay, keeps rig prices responsive without a price formula doing the work.

---

## 6. What exploits or guaranteed-profit loops could emerge?

| Risk | How it would arise | What prevents it [HYP] | Test |
|---|---|---|---|
| **Guaranteed contracting income** | Steady demand at a price above the rig's costs | Finite demand (ventures with finite capital); competition from NPC rigs; failure risk under footage; client insolvency | Matched worlds: the distribution of a contracting-only company's five-year worth must include losses, as the land-speculation study of `M10-PLAN.md` §8f.1 did |
| **Information arbitrage** | The contractor's crew sees a client's hole: shows, sands, depth to pay. The contractor leases nearby before the news is public | **A design decision.** Historically real, and contested ("tight holes"). Options: allow it (it is observation, not a leak of truth); delay what the contractor may act on; or make clients choose secrecy at a price | Measure the edge in leasing taken after contract work, against base |
| **Risk shifting without price** | A Wildcatter hires by the foot in quicksand and leaves the failures to the contractor | NPC contractors price from public facts (depth, ground "known as quicksand"). Better knowledge is a legitimate edge, but it must not be systematically free | The contractor's realised margin by ground type |
| **Abandoning a contract cheaply** | Hire, learn from the first feet, cancel | The terms say what is owed on cancellation [OPEN] | — |
| **Re-letting rigs** | Hire an NPC rig cheaply, let it on dearer | Disallow, or allow under the same rules for all (Rule 3). Decide explicitly | — |
| **Boom pricing** | The player strikes, then lets its rig to the Rush at high prices | Legitimate: an opportunity from counterparties' needs (Rule 5). Must be finite, by the same test | — |
| **Unloseable or stranded states** | A Wildcatter with no rig has no recovery path; a contractor's client defaults mid-hole | `recoveryPaths` must enumerate market paths that really exist, with no lifeline injected (`recovery.ts`) | Bankruptcy tests across origins |

---

## 7. What historical evidence is still needed?

**Found** (in `research/economics-1885-1905.md`):

| Evidence | Standing |
|---|---|
| Footage rates, 1877–98 | VERIFIED |
| The 1888 union scale (footage, reaming, use of machinery) | VERIFIED |
| A whole 1,000-ft Appalachian well, itemised | VERIFIED |
| Gladys City's 1893 hole drilled by Walter B. Sharp, a Dallas water-well contractor | DOCUMENTED |
| American Well & Prospecting: a water-well contractor, Corsicana 1894 | DOCUMENTED |
| The Corsicana farm-out, 1894 | DOCUMENTED |
| The Lucas well drilled under contract to 1,200 ft | DOCUMENTED, rate not found |

**Still needed** [OPEN]:
1. **Contract forms on the Gulf Coast, 1890–1901:**
   - footage or day work;
   - who furnished casing, fuel and water;
   - payment schedules (on completion, or by stages);
   - liability for lost holes;
   - terms on cancellation.
2. **Rates in Texas.** Only Pennsylvania's are documented, and its contractors and rigs were travelling south.
3. **Contractors in the county:** how many there were, and how rigs moved between fields (rail, cost, time).
4. **Water-well demand** around Beaumont: towns, railroads, ranches and rice irrigation (artesian or not).
5. **Pre-strike ventures:** how many formed in Jefferson County and the surrounding counties, 1885–1900, and their capital (Gladys City's is not found).
6. **Confidentiality** of logs, and whether contractors were barred from using what their crews saw.

---

## 8. How would we measure whether the Driller and the Wildcatter produce meaningfully different first hours?

Measurement waits for approval. The method is fixed here before any build, so that it cannot be tuned to a result.

1. **Decision inventory.**
   - In played sessions (PLAYCRAFT, iPhone and desktop) and in harness logs, classify every command and answered question in the first hour by kind: location, land, rig/contract, drilling technique, finance.
   - Compare the distributions. Each origin's first question should dominate its own first hour, and different origins should be measurably different, not the same mix.
2. **Capital at risk before evidence:** the share of the starting capital committed before the first observation from the company's own hole, by origin.
3. **First revenue:** its source (contract or oil), its timing, and its spread across matched worlds.
4. **Barren country:** in the 30% of matched worlds with no reachable oil, survival, the routes out, and how the end is explained, for each origin. The outcome is expected to differ: the Driller's should survive more often. The test is that each outcome is intelligible.
5. **Dominance:** if one origin weakly dominates another across matched worlds and play styles, the distinction is redundant and is reported as such.
6. **The control:** today's start and its measurements are frozen as the baseline. Any build that changes `company.contract` changes the control, so the baseline is recorded before it, never re-derived after.

**[OPEN]** What counts as "meaningfully different" must be agreed before measurement, as M10.0's acceptance bands were.

---

## 9. Questions for review
1. Is converting Rush wells into rig-consuming client ventures acceptable as the one unavoidable M14 step?
2. Should information arbitrage by contractors be allowed, delayed, or priced through client secrecy?
3. Footage and day forms only, with farm-outs waiting for the shared "interests" mechanic?
4. Do Rules 5 and 6 survive this investigation as written? On the evidence here, yes: their test is conservation of money, rigs and days.

---

## 10. Decisions (contract-market review)
1. **Approved: rival ventures hire finite drilling capacity** (§3.1). It is a foundational correction, not a mechanic exclusive to the Driller.
2. **Approved: contractors may act on observations from their own operations** (§6, information arbitrage).
   - Hidden truth, operational observation and public information stay distinct.
   - Confidentiality is deferred, pending research.
3. **Approved: footage and day contracts only.** Farm-outs wait for the ownership mechanic.
4. **Approved: Rules 5 and 6 are adopted** (`ORIGINS.md` §2).

The guardrails are recorded in `ORIGINS.md` §7. Implementation still needs approval, step by step (`contract-market-plan.md`).
