# Player-experience audit (after contract-market step 4)

> **Review decisions (29 Nov 2026):**
> - **Direction.** First oil should be the **inciting incident** of the campaign, not its climax. BLACK GOLD is ultimately about building an oil company and living through the transformation of the county and the industry, more than about discovering oil.
> - **Spindletop.** The arrival of Spindletop in 1901 is a potentially major campaign milestone.
> - **Two tracks.** The simulation roadmap and player-experience development are separate but coordinated tracks.
> - **No implementation of this audit's recommendations yet.**
>
> **Status: FINDINGS ONLY.** Nothing was implemented as part of this audit. It is for review, so that the next development priorities can be set together.
> - **Build:** production `6634840` (step 4), https://black-gold-sigma.vercel.app. The bundle was verified byte-identical to the audited local build.
> - **Date:** 29 November 2026.
> - **Premise:** the simulation is the foundation; the player experience is the product. A mechanic that functions is not assumed to be enjoyable.

## 0. How the game was examined, and the limits of that
| Source | What it gives | Limits |
|---|---|---|
| **Real-time play sessions** (Playwright, iPhone 13 and desktop 1440×900), at the speeds a player chooses (`scratchpad/audit/*.cjs`): (a) a first hour from the opening; (b) the strike, first oil, the Rush and years of production; (c) the common failure arc; (d) the gusher at the rig | Wall-clock timings, the screens a player actually sees, a video of the rig | The play was scripted. A person was not playing. Feelings such as fun, boredom and tension are **judgements from evidence**, marked so; they are not measurements |
| Screenshots and video frames | Ten images, filed in `player-experience-audit/` | One seed for the strike arc, one for failure |
| Source reading (`src/render`, `src/ui`, `rigAudio.ts`) | What exists: every sound, every animation, every event's presentation | |
| PLAYCRAFT (74/100, medium confidence) and PIXELCRAFT (80.8, **low** confidence: one screen reached) | A few **measured** items: time to interactive, text sizes, touch targets, motion when idle, axe accessibility | Most PLAYCRAFT items are inferred by searching the source for patterns. Some are false positives ("found hitstop", "highscore"). Only its measured items are used here |
| Earlier measurements: the m7 first-hour baseline and the step 3/4 studies | How often scripted profiles reach oil (2.5–17% producing within 3 years, excluding the omniscient bound), and the Rush's shape | Scripted profiles, not people |

**A human playtest is the missing evidence.** Several conclusions below (§4, §5, §10) should be confirmed by watching two or three people play the first 30 minutes.

---

## 1. Verdict in brief
BLACK GOLD has an **exceptional foundation and a distinctive identity**, but today it plays as an **interactive historical document with a simulation inside it**, not yet as a commercial game.

- **What it does better than almost anything in its genre:** the look of an 1890 county survey plate, a written voice, and an honest relationship between what is known and what is guessed. "Blank paper means unknown, not empty" is a genuinely original idea that ties mechanics to presentation.
- **What is largely absent:** the player experience *around* the simulation:
  - an arc and goals after first oil;
  - staged moments when important things happen;
  - a county that visibly lives and changes;
  - sound beyond the rig;
  - faces and a recurring cast;
  - any sense of stakes after success.
- **The sharpest finding.** On the strike path, the stated goal ("Bring in a well before the money runs out") was met at **19 game days and about 4 real minutes**. The Rush that follows plays out in **about 2 real minutes** of Skip. After 1893 the county is **static for the remaining 25 game years**: the well declines to 0 bbl a day, no news after October 1893, cash flat, no end. On the failure path, the county is empty and silent for the whole decade.

---

## 2. Visual identity and historical atmosphere
**Working (strong):**
- **A coherent, original art direction:**
  - the plate is an engraved 1890 survey map (county print in brown, the company's hand in red, Bodoni type, paper texture);
  - surveys are drawn as abstracts with owners' names, hachured hills, the Neches bottoms, the T&NO railroad and Beaumont (images 01, 07);
  - nothing looks like a stock game UI.
- **Desktop is the strongest composition** (image 07): notes in the left column, the map and the section as figures, captions as on a printed plate.
- **The rig scene's line-art style matches the plate.** It has a derrick, walking beam, band wheel, boiler, bunkhouse and tent, sky light by the hour (dawn, day, night with the moon), and a cutaway of the hole that shows formations as bailed and the casing (images 03, 04).

**Missing or weak:**
- **There is no opening moment.**
  - No title, no establishing image, no introduction to who the player is.
  - The first line the player reads is a developer message: *"New campaign started with seed 0000000000b10005."* (image 01).
- **The atmosphere is still.**
  - On the map, the only motion is a small train and wisps of mill smoke. On the phone's opening view they are mostly off-screen.
  - PLAYCRAFT measured 0% of the screen changing without input. The plate reads as a static print.
- **Places are labels, not places.** Beaumont is a pink grid that never grows, and no one is in the county: no teams, no wagons, no other parties surveying, no camps.
- **On the phone the map gets about 45% of the first screen,** and the long notes column below it carries most of the game (a page about 5,600 px tall by 1918).

## 3. Drilling: presentation, animation and physical feedback
**Working:**
- **The rig animates as a mechanism:** the walking beam rocks, the tools rise and fall, the engine smokes (image 09).
- **The cutaway shows what the company knows:** sands, clays, the casing strings, the depth reached, "unknown" below.
- **Status lines are physical and specific:** "too much slack in the line", "the jars broke them loose".
- **Hand drilling has a feel instrument** (a dial, "striking square", hold Feed) and synthesized blows that change with how the tools strike.
- **The gusher** (image 04): oil sprays over the crown block in black drops, and the gusher's roar plays.

**Missing or weak:**
- **Hand drilling is a toy-scale activity inside a long job.**
  - At the rig's 1× (10 game minutes a second), a novice rhythm made **14 ft in 60 seconds** and stuck the tools from slack (image 02).
  - A 1,335-ft hole by hand at 1× would take on the order of 90 minutes of real time.
  - So in practice the player hands the line to the driller at 16×. The core physical activity of the game is delegated within the first minute. [judgement from timings]
- **The physical feedback is visual only.** No screen response to a stuck tool or a blow-out, no haptics on phone, and the rig's sound is off unless turned on.
- **The gusher, the game's payoff, is undersold:**
  - the result card covers it within about 3 seconds;
  - the spray is cropped at the top of the frame on the phone;
  - the moment is not held (no slow beat, no camera, no crowd);
  - the card offers "Pull the casing" beside "Cap it and sell the oil", which deflates it.
- **Watching from the plate, first oil is a line of status text** and "Next: You struck oil." The map greys for night (image 06 shows the same view later), and nothing on the map erupts.
- **Desktop rig view** (image 08): a small rig in a very large empty sky, with the HUD in a box at top right. Much of the screen is unused.

## 4. Sound design and environmental ambience
**Exists ([CODE] `src/ui/rigAudio.ts`, the only audio in the game):** all synthesized, no files.
- At the rig: prairie wind (filtered noise), the blow of the tools (it varies with contact and slack), engine chuffs, and the gusher's roar.
- It starts only after the player presses "Sound on" in the rig view.

**Absent:**
- **The plate, where the player spends most of the game, is silent:**
  - no prairie, town, train, wind or weather;
  - no sound for the month's end, a lease signed, money spent or received, news, the Rush arriving, a rival striking, a dry hole or the end of a campaign.
- No music.
- No mix or setting beyond mute.

**Effect [judgement]:**
- For long stretches the game is a silent reading experience.
- The strongest emotional lever of a period game (a still prairie broken by a train whistle, a distant engine, the roar of a gusher heard from the map) is unused.

## 5. The first 5, 15, 30 and 60 minutes (measured timelines)
**Strike path** (a lucky seed, an informed player; iPhone; real seconds):
| Real time | What happens |
|---|---|
| 0:00 | The plate. "Next: Tap a survey near a hill and walk the ground." |
| 0:13 | The ground is walked (4×, 9 s): "Nothing noticed this time: a low rise is easily walked over." |
| 0:19 | Asked in Beaumont, then leased ($250) and staked ($350). The rig view opens |
| 0:34 | The derrick is up. A minute of hand drilling, stuck at 14 ft, fished free |
| ≈ 2–4 min | The driller makes hole at 16×, with three recommendations on the way (pipe at 201 ft, a fishing job at 383, pipe at 479). **OIL at 1,335 ft.** "Oil." card, cap it, then the "The goal is met" sheet (image 05) |
| ≈ 4–6 min | Month skips. About $56,000 accumulates over 21 game months. Other operators arrive. News lines accumulate in the notes |
| ≈ 6–10 min | The Rush (to 20 rival wells by 1893) plays out as text in the notes and ink marks on the map. **On the phone, the field is off the default map view** (image 06) |
| 10–60 min | **Nothing new happens.** The well declines to 0 bbl a day, the last news is from October 1893, and cash stays flat through 1918 (image 10). The player can drill offsets or hire a contractor's rig: more of the same loop, with no new goal |

**Failure path** (the common case. In the m7 baseline only 2.5–17% of the realistic scripted profiles produce within three years):
| Real time | What happens |
|---|---|
| 0:00–2:40 | First hole at 16×, with **six recommendations** from the driller, each pausing the game (pipe three times, fishing twice, "decide"). Plugged dry at 1,168 ft, $982 spent |
| 2:40 | $268 left; a derrick costs $350. Contract work: 30 days for $400, about 2 s at Skip, twice |
| ≈ 3–15 min | The second hole: lease, site, drill. A large majority of players meet another dry hole here [m7 baseline] |
| Thereafter | Without debt there is no ending. The script's company drifted for ten years on delay rentals with **no other activity in the county at all** (image 07, 1900) |

**Reading [judgement from timings and screens]:**
- **0–5 minutes:** the strongest minutes: a clear next step, the plate, the rig, the driller's voice. The tension of the first hole is real, especially the stuck tools and the decide prompt.
- **5–15 minutes:**
  - With oil, the climax has already happened and the game has no second act.
  - Without oil, the loop is "spend, drill at 16×, answer prompts, read the result", repeated at a smaller budget. The scenery never changes.
- **15–30 and 30–60 minutes:** no new content, places, people, mechanics or goals are introduced. Step 4's hiring and the M10 hauling and purchaser lines exist, but they surface as rows in the notes rather than as events.

## 6. Pacing, anticipation, tension and payoff
**Working:**
- **Anticipation in the first hole is genuine:** "unknown" below the bit, the log filling in, the driller's judgement.
- **The "decide" prompt is a good dramatic beat:** *"This hole has cost $982 to 1167 ft, and no show of oil or gas… That is no proof there is nothing below."*

**Weak or missing:**
- **The pacing curve peaks at minute 3–4 and then flattens** (strike), or repeats one beat at decreasing stakes (failure).
- **Payoff is a text card with statistics** (images 04, 05), not a spectacle or a reaction. There is no one to tell, no town that hears of it, no rival who notices.
- **Interruptions as tension are stop-start.** Each recommendation pauses the game, and at 16× they come every 15–30 s on bad ground. The player must answer and restart time. It is honest, but it reads as administration.
- **There is no escalation after the first success:** bigger stakes, a rival's threat, a market turn, a disaster, a deadline.

## 7. Waiting and downtime
**Working:**
- **Time controls respect the player:** Skip runs to the next thing that needs them, at most a month. A month at Skip is about 1–2 real seconds.
- **The driller can be trusted to act within a budget,** which cuts prompts.

**Weak or missing:**
- **Waiting is invisible.** A month passing is a number changing in the purse; nothing is shown (teams hauling, a ledger page turned, a newspaper).
- **The party walking a survey** (a figure on the map) is the one place where waiting is shown, and it is small.
- **Step 4's line for a contractor's rig** (a median of 12 game days per hole in the study) is a sentence in the notes.
- **Nothing to do while waiting.** The player cannot prospect elsewhere while drilling: one task at a time for the field party, one well.

## 8. Does the world visibly change around the player?
**Working:**
- Rival derricks, dry holes and producers are drawn in ink with the county's own conventions, and oil soaks the paper where a well came in.
- Haul routes and purchaser lines are drawn.
- Daylight changes over the sheet.

**Weak or missing:**
- **The change is small, monochrome and often off-screen.**
  - The phone's default framing is Beaumont, not the field (image 06).
  - Beaumont never grows. No tanks, teams, camps, saloons or crowds. The railroad does not respond.
- **Before a strike, no one else exists.** The county has no other parties, rigs or rumours of them. After the Rush settles (about 3 game years), it never changes again.
- **History does not arrive.**
  - The campaign runs past 1900 with no sign of it, though **Spindletop (10 January 1901) is in this very county**, beside Big Hill on this map.
  - Whether, and how, the game should meet its own history is a design question, not a defect.

## 9. Do contractors, rivals and drillers feel like recognisable personalities?
**Working:**
- **Drillers are the best-realised people in the game.** Each has a name, years at the tools and a remark in Beaumont's voice ("An ordinary hand, by the talk. Spends the company's money as if it were his own."). Their recommendations are first-person and specific ("I'd run the 10-inch now, though the shoe will sit in grey sand: it will hold the walls up, not the water.").
- **Step 4 adds** contractors' drillers with a public county record, and the contractor's driller giving a hole up "as lost" in his own words.

**Weak or missing:**
- **Faces.** No portraits or sketches; a driller exists as a line of text and the Crew sheet.
- **Continuity.** No recurring character carries over between moments. The driller does not react to the strike or to a dry hole beyond a status line, and does not remember.
- **Contractors and rivals are names in a news list** ("Hollister & Pike has shipped its rig out of Beaumont by rail: too little work in the field to wait for."). Their behaviour is rich in the simulation (money, terms, leaving, returning, giving up) but **is never staged as character**: no rival operator to know, envy or compete with, no one who reacts to the company.

## 10. Do economic events become memorable experiences?
**Largely no** [judgement]. They are correct, honest and well written, but they are **lines and numbers**:
- the strike (a status line and a card);
- monthly sales (a purse that changes);
- the yearly oil price (a sentence);
- the Rush (news bullets);
- a rig shipped out (one bullet);
- a contractor's lost hole on the company's land (a settlement line: "$0, $700 back");
- the well's decline to zero (a table row reading 0).

None is framed as a moment: a headline, a telegram, a scene, a sound, a choice under pressure. The simulation produces stories, as the step 3–4 reports show (contractors churning, a rig shipped out and coming back, a driller giving a hole up in quicksand), but the player is not shown them as stories.

## 11. UI quality, spatial layout and information hierarchy
**Working:**
- **Typography and spacing are consistent and deliberate** (PIXELCRAFT: Visual 87.8, Consistency 85.4).
- **Controls are honest:** disabled buttons say why ("lease the land first", "one well at a time").
- **Mobile works.** The layout holds on iPhone 13 (PLAYCRAFT Mobile 84), and the e2e suite runs on the phone.
- **Response time is measured fast** (8–21 ms to a visible response).

**Weak (measured or seen):**
- **Hierarchy on the phone.** The notes column is long, about 5,600 px by 1918 (image 10):
  - the plan, the well line, production, hauling, the field's news, the logs, the hire block and the survey;
  - the most important thing at a moment is not always first;
  - the map and notes compete.
- **The rig view reads as an instrument panel:** DEPTH, CUTTINGS, BIT, CASING bars, FUNDS, then a grid of boxed buttons.
- **Measured issues:**
  - smallest text 11 px ("PLATE I");
  - clock-bar targets of 40 px ($1,500, Campaign), under 44;
  - no pressed state on some buttons;
  - no main landmark (axe).
- **Generic-design tells** (PIXELCRAFT, advisory): the left stripe on the notes blocks and the small spaced label over headings. Both are arguably part of the plate idiom.
- **Seen on screen:**
  - the tent overlaps the bunkhouse at the right edge of the phone's rig scene (image 02);
  - desktop rig composition (§3);
  - result cards overlay the action (image 04).

## 12. A cohesive commercial game, or a simulation dashboard?
**Today: a beautifully art-directed simulation instrument, closer to the second.** [judgement]

- **The identity is cohesive and distinctive.** That is rare, and it is the asset to build on.
- **What makes something feel like a commercial game is mostly missing:**
  - a framed beginning;
  - a campaign arc with a second and third act;
  - staged moments;
  - sound and music;
  - characters with faces and continuity;
  - a world that changes in view;
  - an ending.
- **Much of the play happens in text panels and tables** (notes, books, logs, the hire block), which is where the "dashboard" feeling comes from.

---

## 13. Small defects found during the audit (not fixed; for a decision)
1. The first status line a player reads is *"New campaign started with seed …"* (a developer message).
2. The field notes' subtitle is fixed at *"Spring 1890. Somewhere under this prairie, perhaps, is oil."* It still reads so in 1918.
3. The result card offers **"Pull the casing"** on a gusher, beside "Cap it and sell the oil".
4. The gusher card covers the gusher within about 3 s. On the phone the spray is cropped at the top.
5. On the phone's rig scene, the tent is drawn over the bunkhouse at the right edge.
6. "The field's teams: about 25 at work, enough for what the field sends" is shown when the field sends 0 bbl (image 10).
7. The company's own well declining to zero is shown only as a table row. There is no notice when production ends.
8. A campaign with no debt never ends. A company with $118 and nothing in prospect drifts indefinitely.

## 14. Areas that need dedicated development (candidates for prioritisation; nothing implemented)
In my judgement, ranked by how much each would change the player's experience:

1. **A campaign arc after first oil.** The stated goal ends at first oil, and the world goes still about three game years later. The game needs a second and third act:
   - ambitions and goals (the Origins framework's identities are the natural carrier);
   - escalating stakes;
   - an era that moves, and a decision about how the game meets its own history (Spindletop, 1901, in this county);
   - a defined ending.
2. **Staged moments.** First oil, a dry hole, the Rush arriving, a rival's strike, a rig leaving, a well dying, the month's accounts. Each wants a presentation beat:
   - framing, a held moment, sound;
   - a period artefact such as a newspaper column, a telegram or a ledger page;
   - instead of a status line.
3. **A living county.**
   - The map's framing follows the action.
   - Beaumont grows with the field; people, teams and wagons are visible.
   - Rivals' derricks work.
   - The county is visibly inhabited before a strike. This overlaps step 6's demand before a strike.
4. **Sound:**
   - ambience on the plate (prairie, town, train);
   - event sounds;
   - a restrained period score;
   - sound on by default after the first gesture.
5. **Faces and a recurring cast.** Portraits or sketches for drillers, contractors and rival operators. People who remember and react. Rivals with identity.
6. **The drilling beat.** Decide what the hands-on rig is for:
   - either make specific moments hands-on (spudding, the first sand, the show, the strike);
   - or embrace delegation and stage the driller's work, so the 16× default is a designed experience rather than a workaround.
7. **Waiting and interruptions.**
   - Batch or soften the driller's prompts at speed.
   - Show time passing.
   - Give the player things to do while a well drills.
8. **UI hierarchy:**
   - the phone's notes column ordered by what matters now;
   - the rig HUD made less instrument-like;
   - desktop rig composition;
   - the measured accessibility and target items.

The simulation work since M7 (reservoirs, the Rush, hauling, purchaser lines, the contract market) produces the raw material for 1, 2, 3 and 5 already. The gap is presenting it.

## 15. Evidence index
| Image | Shows |
|---|---|
| `01-phone-opening.jpg` | The first screen on an iPhone 13, with the seed message |
| `02-phone-hand-drilling-stuck.jpg` | Stuck at 14 ft after a minute by hand. The tent overlaps the bunkhouse |
| `03-phone-rig-controls.jpg` | The rig HUD and controls |
| `04-phone-gusher-and-card.jpg` | The gusher, then the result card covering it |
| `05-phone-goal-met.jpg` | "The goal is met" at 19 game days |
| `06-phone-1895-plate.jpg` | 1895 on the phone: the field off the default view |
| `07-desktop-1900-failure.jpg` | The failure arc in 1900: an empty county |
| `08-desktop-rig-hired.jpg` | The desktop rig view (step 4's hired panel) |
| `09-phone-rig-animation-frames.jpg` | Eight frames of the rig working |
| `10-phone-notes-1918.jpg` | 1918: the well at 0 bbl, the last news from 1893 |

The PLAYCRAFT and PIXELCRAFT reports are in `gitcraft-out/` (not committed) and in the GITCRAFT history stores (`20261129172417-pass-01488ba1`, `20261129T172209Z-audit`).
