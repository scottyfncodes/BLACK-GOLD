# Operation Find the Fun: gameplay audit and redesign proposal

> **Status: FOR REVIEW. Nothing was implemented.** No game code, parameter, golden hash or save format was changed.
> - **Build audited:** production `1f520c2` (https://playblackgold.vercel.app). The live bundle was verified byte-identical to a local build of `main`, apart from the stamped build id.
> - **Date:** 1 December 2026.
> - **Builds on:** `player-experience-audit.md` (29 Nov), `step5.2-depth-proposal.md` and `step5.2-validation.md` §12. Findings already made there are cited, not repeated.

**Labels:** [M] measured in this audit · [CODE] read in the source · [P] earlier report, cited · [J] design judgement.

---

## 0. How the game was played
- **A scripted zero-knowledge player** (Playwright, iPhone 13 and 1440×900 desktop, against the production build) that does only what the screen tells it:
  - taps the ringed hill the guide points at, then presses whatever the guide card offers;
  - accepts the driller's recommended choice every time (his red button);
  - advances time only with **Carry on**.
- **Worlds:**
  - `ac901e6d25c2742e`: the e2e "strike" world, where informed play reaches oil at 1,335 ft [P];
  - `5f00d0e1a2b3c4d5`;
  - one fresh random save.
- **Two arms:** the default standing orders ("Ask before spending"), and "Use his judgement" ($150 a month, the existing default budget).
- **Limits:**
  - A script is not a person. It shows what the game *asks* of a newcomer and how fast; it cannot show what a newcomer *feels*. Those readings are marked [J].
  - A human playtest (§9, A10) is still the missing evidence, as the 29 Nov audit said.
  - Two harness artefacts were found and excluded: a 30 s locator wait after each fishing job, and a re-walk loop.

## 1. Current gameplay assessment

**In one line:** BLACK GOLD's decisions are in the wrong places. The time is not too long.

| Phase | What a guided newcomer does [M] | Real time | Decisions asked | Of which a newcomer can evaluate |
|---|---|---|---|---|
| Scout → lease → stake | Tap hill, *Walk it*, *Carry on*, *Lease it* ($550), *Stake a well* ($350), tap | **5.5 s** | 2 (lease, where to stand the derrick) | 1 |
| Hole 1 (N. Bell No. 1) | Driller works; 6 interrupts: three strings of casing, two fishing jobs, then "plug it" | ≈ 15 s | 6 | 1 (plug) |
| Hole 2 | Stuck at 66 ft twice, drive pipe, set it, "plug it" | ≈ 10 s | 5 | 1 |
| Then | $132 left on game day 31. "There is not enough money for another well." | — | — | — |

- **The same failure appears on the second world.** The desktop run on `5f00d0e1` ended with two dry holes and **$29 by game day 22** [M].
- **The strike world has oil at 1,335 ft for a player who reads the ground first** [P]. The guided newcomer never learns that it was there.
- **"Use his judgement" cut interrupts from 11 to 8 and changed nothing else.** The $150 monthly allowance is spent by the second fishing job, and he asks again: *"That is past this month's allowance, so I'm asking."* [M]

### What this means
1. **The guide teaches blind play.**
   - The road is Scout → Lease → Stake → Drill → Oil. It goes from the first sign straight to a lease and a derrick.
   - It never points at the three cheapest and most interesting tools: *Ask in Beaumont* ($0.25), *Send for a geologist* ($10), and *ask a settler about his water well* ($0.50).
   - Those tools are what separate the m7 **blind** profile (2.5% producing within three years) from the **informed** one (14.2%) (step 5.2 §12.2, A1). The guide reproduces the blind profile in the hands of a real newcomer.
2. **Every interrupt in the first hole is a technical question a newcomer cannot answer.**
   - Examples: *"I'd run the 10-inch now, though the shoe will sit in grey sand: it will hold the walls up, not the water"*, or *"I'd drive the 10-inch through it, and for that we need a drive head and clamps"* (images 03, 05).
   - 9 of 11 prompts were casing, driving or fishing. The two business decisions (plug or go on) came last, when the money was already gone.
3. **Drilling is not slow; it is a flurry.**
   - Carry on (step 5.2 P1) works as designed: a 600 ft hole passes in about 15 real seconds.
   - The problem is not dead time. It is that a 30-day, $1,000 gamble resolves as a stack of modal prompts with no anticipation, no reveal and no story.
4. **Failure is fast, total and mute.**
   - After a dry hole, the rig view shows the scene and gauges but **no result and no next action for 3.5 seconds** (image 04): the verdict card waited as long as it does for a gusher. *(Corrected in step 1: the audit first read this as the card sitting below the fold; it was the entrance delay.)*
   - What the hole taught is not shown.
   - The guide card's next step is cut mid-sentence: *"Pull the casing from the T. Byrd No."* [M]. The cause: `firstSentence()` treats "No." as a full stop [CODE `ui/advice.ts`].
5. **The foundation is excellent, and nearly everything needed is already simulated.**
   - Already built: truth and knowledge, readings with stated uncertainty, the driller with temperament and standing orders, the reckoning, Carry on, Stop at, the Rush, the ledger.
   - This is a presentation and orchestration problem far more than a simulation problem.

### Problem type, separated
| Type | Findings |
|---|---|
| **Simulation mechanics** | Sound. Two orchestration gaps: fieldwork is one errand at a time (an informed player runs about 60–100 errands over 42 surveys [CODE `m7.harness.ts` `doFieldwork`]); standing orders have a monthly budget that a hole outruns |
| **Gameplay balance** | The opening is balanced for *informed* play (A1 passes). Its harshness lands on whoever skips reading the ground, which is exactly whom the guide produces |
| **UI presentation** | Prompts are technical; discoveries, shows, strikes and dry holes are status text; phone hierarchy; two dead ends (§2, F2 and F6) |

## 2. Friction, ranked by severity
| # | Friction | Type | Evidence |
|---|---|---|---|
| **F1** | The guide routes newcomers past reading the ground, into blind drilling and a near-certain loss of the purse in about 30 real seconds | UI / design | [M] both worlds; m7 blind 2.5% vs informed 14.2% [P] |
| **F2** | **Dead end:** tools stuck on a Sunday at the rig. *Fishing job* is disabled, there is no speed control in that panel, and the rig's keyboard has no speed keys (the map's are off while the rig is open). The clock sits at 01:00 | UI defect | [M] image 06, both desktop arms; [CODE] the plain `stuck` branch of `RigView.tsx` renders no `rig-speeds` |
| **F3** | Interrupts are technical (casing, driving, fishing: 9 of 11) and come every 1–4 real seconds | Design | [M] prompt log |
| **F4** | Reading the ground is serial administration: 3 taps per errand, about 60–100 errands for informed play | Orchestration | [CODE] m7 informed profile |
| **F5** | Payoffs are text: first sign, the reading, a show, the strike, the dry hole. The gusher's card covers it, and still offers "Pull the casing" | Presentation | [P] audit §3, §13; [M] |
| **F6** | A dry hole's verdict and its actions arrived only after the gusher's 3.5 s hold (first misread as below the fold); what the hole taught is not shown | UI | [M] image 04 |
| **F7** | Information arrives before it matters. Opening screens show the well logs' "first water sand under the gravel", haul rates and royalty arithmetic. The desktop gives about 40% of the screen to an empty Fig. 2 | UI | [M] images 07, 08 |
| **F8** | Standing orders exist but are buried in the crew sheet, default to "ask", and run on a monthly budget smaller than one bad hole | Design / UI | [CODE] `crew.ts:171`; [M] judgement arm |
| **F9** | Five speed buttons on the clock bar. The newcomer used only Carry on; 1×/4×/16× matter only for hand drilling | UI | [M] |
| **F10** | After first oil there is no arc, and failure has no "what now" beyond a sentence | Design | [P] audit §1, §5 |
| **F11** | Small defects: a stake tapped outside the lease is refused with a status line only ("You hold no lease on the C. Vaughan survey"); "Set 10-inch $0" wraps on the phone; the rig label overlaps the engine; a walked-out survey keeps offering *Walk the ground* | UI | [M] |

## 3. Keep / Simplify / Automate / Remove
| | Keep (core identity) | Simplify | Automate | Remove or hide |
|---|---|---|---|---|
| **Exploration** | Truth/knowledge split; evidence by provenance; readings with stated uncertainty; blank paper means unknown | The survey sheet: what we know first, costs second; haul and royalty arithmetic one tap away | **Expeditions:** walk a hill's surveys as one order, as queued `fieldwork.*` commands | *Walk the ground* on a survey already walked out (keep it in the notes) |
| **Land** | Leases, owners, asking price, rentals | *Lease it* / *Offer less* stay; the lease is outlined on the map when staking | — | — |
| **Drilling** | Driller as a person; his counsel; the reckoning; Stop at; hand drilling at the rig | Rig HUD: Cuttings and Bit bars only when the player has the line | Routine casing, driving and the first fishing job within the hole's budget (existing `judgement` authority) | 1×/4×/16× from the map's clock bar (keep them at the rig for hand drilling) |
| **Money** | Ledger, bank, period prices, real risk | Before the spud, one line on the stake card: cost to target vs money left | Month-end books (already silent) | — |
| **Outcomes** | Dry hole, gusher, capping, the Rush | — | — | "Pull the casing" on a gusher card; the developer seed line on *New campaign* |
| **Time** | Carry on until needed | Pause + Carry on on the map | — | — |

## 4. Proposed first-session experience
**Principle:** spend the newcomer's first minutes where the game is cheapest and most curious, which is reading the ground. Make drilling a supervised gamble with a few staged beats. Make failure teach.

| Real time | Beat | What the player feels | Built from |
|---|---|---|---|
| 0:00–0:45 | A one-screen cold open: a period letter, "Your backers have staked you $2,500 and one rig. Find oil before it is gone." The map, a ringed hill, *Send the party out* | Purpose, stakes | New copy; the guide card |
| 0:45–2:30 | **Expedition 1** around the hill: 3–5 surveys walked as one order. Finds return one by one as carmine sketches on the map and a notebook page ("gas bubbling in the bar ditch, Tull survey") | Curiosity, first discovery | `fieldwork.walk` queued; evidence rendering |
| 2:30–4:00 | **Read the ground:** the guide's new *Read* step. *Ask in Beaumont*, a settler's water-well log, *Send for a geologist*. The reading returns as a letter with a depth range and its basis | Anticipation; "now I know something" | Existing consult and inquire, and `reading` evidence |
| 4:00–5:00 | **Lease and stake** with a **Drilling orders** card: target depth (from the reading), standing orders (Careful / Balanced / Bold, §5), and the reckoning: "about 38 days and $640 to 1,000–1,200 ft; $1,300 left after: one more try" | Informed risk | Reckoning, Stop at, `crew.orders` |
| 5:00–9:00 | **Supervised drilling.** The derrick rises; the cutaway fills; routine pipe and fishing pass as log lines and animation. Stops only for the beats in §5 | Tension and anticipation, not administration | Carry on; the interrupt filter |
| ≈ 9:00 | **The verdict, staged.** Strike: the gusher holds about 4 s, then the card sits below the spray. Dry: a *Hole account* page (rock met or not, sands logged, what it says about the rise); the section and map update; then a *What now?* sheet with 2–3 real options (offset, new ground, contract work, borrow) | Payoff, or an intelligible failure that points somewhere | `account` evidence, recovery paths |
| 10–15 | Second hole, or first oil and the first month's sale (a Chronicle entry and the newspaper line) | Momentum | Production, ledger |
| 20–30 | The Rush arrives (rival derricks on the map), offsets and expiring leases; hiring a contractor's rig while your own drills (second rig at work) | Expansion pressure | The Rush, step 4 hire |

**Failure stays possible.** A newcomer who reads the ground has informed-profile odds (≈14–17% producing within three years [P]), not guaranteed oil. The redesign moves newcomers from the blind ladder rung to the informed one. It does not move the ladder.

## 5. Drilling: supervised by default, and a challenge to the brief
**Challenge:** do **not** build *Careful / Balanced / Aggressive* as a new policy system. The simulation already has two:
- the driller's **temperament** (cautious, economical, methodical, aggressive): fishing and swaging limits, patience for open sand [CODE `judgement.ts`];
- **standing orders** (ask, or use his judgement within a budget) [CODE `crew.ts`].

A third, parallel knob would duplicate them, and the step 5.2 P2 work policies (tours, Sunday) are not legible to a newcomer.

**Proposal:** present the existing systems as one choice on the stake card and the rig.

| Order | Maps to (existing) | He asks you about |
|---|---|---|
| **Careful** | `authority: "ask"` | Every purchase (today's behaviour) |
| **Balanced** (default) | `judgement`, budget = the reckoning's cost to target × 1.25, capped so the company keeps the price of a derrick | Shows, the target reached or missed, a short-money forecast, abandoning, collapse, the strike |
| **Bold** | `judgement`, budget = everything above the derrick reserve | Abandoning, the strike |

- **Temperament stays a hiring choice.** *Careful* with an aggressive driller is a real, characterful combination.
- **Interrupt set (the "meaningful decisions" list):**
  - a show of oil or gas;
  - rock met, or the target passed without it;
  - the reckoning turning short;
  - collapse;
  - abandon or decide;
  - the strike;
  - a budget exhausted.
- **Routine work within the budget becomes a log line** plus a beat on the cutaway, for example pipe lowering or the jars.
- **Hands-on stays.** *Take the controls* keeps the feel instrument for players who want it.

**Engineering note:** the budget is monthly today. For P1, issue `crew.orders` from the stake card as an ordinary command (deterministic, no schema change). A per-hole budget is a P5 simulation change.

## 6. Exploration as the main entertainment
- **Expeditions.** One order sends the party over a hill's neighbourhood. Each find arrives as it is made: a carmine mark, then a notebook line with a small period sketch. The sim stays one errand at a time; a queue of the same commands replaces 3 taps × N errands.
- **The Prospect (built from the existing `interp.prospect`).**
  - The guide asks the player to *draw* their prospect once they have two kinds of evidence.
  - Its sheet lists the evidence for and against, by provenance (seen, logged, told, opinion), and the geologist's range with its basis.
  - **No score, no probability.** Certainty is drawn the way the art direction already prescribes.
- **Every hole reads the ground.** A dry hole's account is pinned to the section, so the second prospect is visibly better informed than the first.
- **Boundaries preserved:**
  - nothing new reads `sim/geology/truth`;
  - everything is rendered from `sim/knowledge`;
  - the `tests/arch` and `truth-invariance` guards apply unchanged.

## 7. UI and navigation
**Phone (iPhone 13), measured:**
- the plate title, subtitle and zoom buttons take about 27% of the first screen above the map;
- the clock bar takes about 20%;
- the map gets about 52% [M image 01].

| Change | Why |
|---|---|
| A one-line title ("Jefferson County · 1 Jan 1890"); zoom buttons inside the map's corner; the map full-bleed to ≥ 65% of the first screen | The map is the game |
| Notes become a bottom sheet with three tabs: **Now** (guide, current operation, what needs you), **Ground** (survey, evidence, prospect), **Company** (books, crew, Chronicle) | Ends the 5,600 px column [P] |
| Clock bar: date, purse, **Pause** and **Carry on** only; speeds live at the rig | F9 |
| Rig: result and actions pinned above the scene's fold; the stuck panel always carries *Carry on* | F2, F6 |
| Every refused tap draws the reason on the map (the lease outline pulses) | F11 |

**Desktop:**
- collapse Fig. 2 until a section exists;
- give the rig's HUD box to the reckoning and the driller's line;
- keep the plate composition.

## 8. Pacing and progression
### The brief's targets against the evidence
| Target | Today [M] | Proposed |
|---|---|---|
| Controls understood in 60 s | The guide gives a first action within 2 s | Keep, plus the cold open (≤ 45 s, skippable) |
| Stake within 2–3 min | **5.5 s** (too soon: blind) | **Not before 2 min, not after 5**, and only after at least one reading-class evidence item |
| Meaningful discovery within 5 min | A lucky world has a sign in 3 s; the reading is never prompted | First surface sign ≤ 2:30; first depth reading ≤ 4:00 |
| First well resolved in 10–15 min | **≈ 15 s** of drilling | **4–9 min** from spud, as 4–7 staged beats. 10–15 min for one hole is too long when the opening affords two or three |
| Expansion opportunity at 20–30 min | Offsets and the Rush exist after a strike; nothing after a failure | Unchanged after a strike. After a failure, the *What now?* sheet always names one funded way forward when one exists |

### Milestones: the Company Chronicle
**Dated entries, written in the game's voice and kept as the company's history.** No XP, no rewards, no currencies.
- Each is derived from existing events, ledger entries or evidence.
- Each gets a moment: a notebook page, a telegram, or the newspaper line.

| Milestone | Derived from |
|---|---|
| First lease | `lease.take` |
| First derrick raised | rig-up complete |
| First sign of oil | first non-mound `surfaceSign` |
| First reading of the rock | first `reading` |
| First show in a hole | `lastShow` |
| First oil | `firstOilAt` |
| First oil sold | the first month's sale in the ledger |
| First 100 barrels sold | `Producer.months` sum |
| First profitable well | the well's net sales ≥ its cost (the well account) |
| Second rig at work | the company's rig and a hired rig drilling at once (step 4/5.1a) |
| First producing field | ≥ 3 company producers on one structure |

## 9. Prioritised roadmap (each step ships alone: PR, live link, measured)
| P | Scope | Size | Sim / save impact |
|---|---|---|---|
| **P0** | **Defects:**<br>• the Sunday-stuck dead end (F2);<br>• `firstSentence` "No." truncation;<br>• phone dry-hole result above the fold;<br>• gusher card (hold, place, drop *Pull the casing*);<br>• refused-stake feedback;<br>• seed line on *New campaign*.<br>**Tooling:** commit the guided-newcomer harness so the criteria below can be run | Small | None |
| **P1** | **Supervised drilling:** the Drilling orders card at the stake (target, Careful/Balanced/Bold, reckoning); the interrupt filter keyed to §5; routine work as log lines and cutaway beats | Medium | None (orders are commands) |
| **P2** | **Read the ground:** the guide gains a *Read* step; expeditions (queued fieldwork); notebook presentation of finds; the Prospect sheet; the dry-hole account pinned to the section | Medium–large | A queued-task field needs `SCHEMA_VERSION` 15 with an empty-queue migration |
| **P3** | **Staged moments and the Chronicle:** cold open; verdict staging; the *What now?* sheet; newspaper and telegram lines from existing news | Medium | None if the Chronicle is derived on load; otherwise a migration that backfills from the ledger |
| **P4** | **Phone and desktop layout:** the §7 restructure | Medium | None |
| **P5** | **Needs separate approval:** per-hole budget semantics; P2 working policies only if playtests ask for them; Origins (Syndicate) | — | Sim, baselines |

## 10. Technical risks and save compatibility
- **Determinism.**
  - P0, P1, P3 and P4 add no state. Orders are issued as `crew.orders` commands, so replays and the golden hashes (`17fe6b3417f2f7`, `1fb9e02fa4d80c`, `0538463288d307`) are unchanged.
  - The m7 profiles do not drive the UI.
- **Expedition queue (P2).**
  - Must live in the sim (fieldwork starts the next queued errand at the moment the last returns), not in the runtime. A runtime queue would make command times depend on frame timing.
  - One schema bump, a migration to an empty queue, and a fixture test, per the existing `format.ts` rule.
- **The interrupt filter** sits in `runtime.ts`'s Carry-on stop rules. `tests/app/carry-on.test.ts` must be extended, not weakened.
- **Truth boundary.** All new rendering takes `KnowledgeView` and the printed map only; `tests/render/truth-invariance` covers it.
- **Saves.**
  - Old saves load unchanged.
  - A save whose orders are "ask" stays "ask" (Careful). New campaigns default to Balanced only when the player confirms the stake card.
- **Bundle and dependencies.** No new dependency. Sketches are canvas and SVG in the plate's line style, so `check:bundle` is unaffected.
- **Scope risk.** P2's notebook art can grow. Cap it at a fixed set of sign sketches drawn with the existing plate kit.

## 11. Acceptance criteria (measurable)
| # | Criterion | Measure | Target |
|---|---|---|---|
| A1 | Guided newcomers play informed | Guided-newcomer harness (follows the guide card and the driller's default) over the m7 960 worlds | Producing within 3 years ≥ 12% (blind today ≈ 2.5%). The m7 ladder is unchanged: blind < informed < disciplined < omniscient |
| A2 | No early blind stake | Same harness | 0% of first stakes before one reading-class evidence item (reading, settler's log or own hole) |
| A3 | Interrupts are decisions | Prompt log per hole, Balanced orders | Median ≤ 4 per hole; ≥ 75% from the §5 business set; 0 for routine pipe or fishing within budget |
| A4 | Pacing | Harness real-time timestamps, phone | First stake 2:00–5:00; first sign ≤ 2:30; first reading ≤ 4:00; spud to verdict 4–9 min |
| A5 | Prospecting is play, not errands | Taps to reach the m7 informed profile's evidence | ≤ 25 taps (≈ 150–300 today, est. from 3 taps per errand) |
| A6 | No dead ends | New e2e: every rig and map state has a visible action or time control, including stuck on a Sunday | Pass on phone and desktop |
| A7 | Phone layout | e2e geometry, iPhone 13 | Map ≥ 65% of the first viewport; result actions in view without scrolling; targets ≥ 44 px; no text < 12 px |
| A8 | Integrity | Existing CI: golden hashes, arch boundaries, truth invariance, the save-format fixtures and migration tests | Unchanged through P0, P1, P3, P4; P2 adds one migration test |
| A9 | Failure is intelligible | Harness: after each dry hole, the *What now?* sheet lists ≥ 1 funded path when `recoveryPaths` has one; the hole account names rock met or missed | 100% |
| A10 | People | 5 zero-knowledge playtesters, 30 min each | ≥ 4 explain why their first hole succeeded or failed; ≥ 4 start a second hole unprompted; ≥ 4 name a discovery they were excited by |

## 12. Evidence index
| Image | Shows |
|---|---|
| `find-the-fun/01-phone-opening.jpg` | Fresh save on an iPhone 13: title and clock bar around the map |
| `02-phone-rig-controls.jpg` | The rig's controls and the reckoning: "No depth to aim at" |
| `03-phone-casing-prompt.jpg` | The first interrupt, a casing question, at 135 ft |
| `04-phone-dry-hole-no-actions.jpg` | Dry hole on the phone, within the verdict's 3.5 s delay: no result or action in view |
| `05-desktop-drive-pipe-prompt.jpg` | "Drive head and clamps" on day 6 |
| `06-desktop-stuck-sunday-no-clock.jpg` | Stuck on a Sunday at the rig: disabled fishing, no time control |
| `07-desktop-first-survey-density.jpg` | First survey selection: leasing, haul rates and royalty before any evidence |
| `08-desktop-opening-empty-fig2.jpg` | Desktop opening: the empty Fig. 2 |

The harness and per-run logs (timestamps, every prompt's text and cost) are in the session scratchpad and are reproducible from the three seeds above.
