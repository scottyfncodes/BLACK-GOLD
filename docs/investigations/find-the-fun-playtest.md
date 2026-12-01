# Find the Fun: fresh-save human playtest protocol

> **Purpose:** find out whether people *enjoy* BLACK GOLD after steps 1–3 (defects, supervised drilling, exploration), which a scripted player cannot tell us. The result decides what steps 4–5 (staged moments and milestones; layout) and the economic balance changes must do.
> **Build:** production, https://playblackgold.vercel.app, on a fresh save.

## 1. Who
- **Five people, none of whom knows anything about oilfield work.** Two who play strategy or tycoon games, two who rarely play games, and one in between.
- **Three on a phone** (their own, in Safari or Chrome), **two on a laptop.**
- Nobody who has seen the game, its docs, or this project.

## 2. Setup (5 minutes)
- **A fresh save.** Open the link in a private or incognito window, so there is no autosave. Or use Campaign → New campaign.
- **Sound** is the player's choice. Note whether they turn it on.
- **Record** the screen and the player's voice, with their consent. A phone's own screen recording is fine.
- **Facilitator script, read as written:**
  > "This is a game about looking for oil in Texas in 1890. Play it however you like for about half an hour. Please think out loud: say what you're looking at, what you expect, and what surprises you. I can't help you, but nothing you do is wrong."
- **During play,** the facilitator only says "What are you thinking?" when the player is silent for 20 seconds, and "Keep going as you would at home" when asked for help. If the player is stuck for more than 2 minutes, note it, then say: "What would you try?"

## 3. What to note while they play
Write the session clock time (mm:ss from their first tap) against each of these. Leave it blank if it never happens.

| # | Moment | Time | Notes (their words) |
|---|---|---|---|
| 1 | First tap that does something | | |
| 2 | Sends the party out (a walk or a round) | | |
| 3 | First find announced (gas, a sour spring, waxy dirt) | | |
| 4 | Asks the geologist | | |
| 5 | Leases land | | |
| 6 | Stakes the first well | | |
| 7 | First driller's question answered | | |
| 8 | First hole ends (dry or oil) | | |
| 9 | Starts a second hole | | |
| 10 | First oil | | |
| 11 | Opens the field book | | |
| 12 | Takes the controls and drills by hand | | |
| 13 | Changes Careful / Balanced / Bold | | |

**Also tally:**
- Times they asked the facilitator for help, and what about.
- Moments of visible delight (a smile, "oh!", leaning in).
- Moments of frustration or boredom (a sigh, flicking through, "what now?").
- Each time they read a paragraph and visibly gave up on it.
- Whether they ran out of money, and what they said when they did.

## 4. Interview afterwards (10 minutes)
Ask each question as written, before any discussion. Rate 1 (not at all) to 5 (completely), then ask "why?".

1. I understood what I was trying to do.
2. I usually knew what I could do next.
3. Finding signs of oil felt like detective work.
4. When I found something, it felt like I had earned it.
5. Waiting for a well to come in felt tense, in a good way.
6. I understood why my first well came in, or didn't.
7. I felt in charge of a company, not operating a machine.
8. I would like to keep playing.

**Then, open-ended:**
- "What was the best moment?"
- "When were you bored?"
- "What confused you?"
- "Was there anything you wanted to do but couldn't?"
- "Describe your company in one sentence."
- "Did any words or numbers mean nothing to you?" (Write them down exactly.)

## 5. How the results decide what comes next
Reported per person and in total, with their quotes. No averages hide a single bad session.

| If … | Then … |
|---|---|
| ≥ 2 people cannot say why their first well failed (Q6 ≤ 2, or they guess wrongly) | Step 4 leads with the dry-hole account and the "What now?" sheet |
| ≥ 2 people give Q3 or Q4 ≤ 2, or never open the field book | Exploration needs stronger moments before anything new: the find on the map, the geologist's letter |
| ≥ 2 people give Q5 ≤ 2, or say drilling was boring | Step 4's staged drilling beats (the spud, the first sand, a show, the verdict) come first |
| ≥ 2 people ran out of money before first oil and called it unfair, not their own doing | Bring the economic balance proposal (separate report) forward |
| ≥ 2 people read a word in the "meant nothing" list | Plain-language pass on those words, at the point they first appear |
| Phone players ask for help more than laptop players | Step 5 (layout) moves ahead of step 4 |
| ≥ 3 of 5 give Q8 ≥ 4 | The direction holds: continue the roadmap as approved |

## 6. Acceptance (from `find-the-fun.md` §11, A10)
- ≥ 4 of 5 can explain why their first hole succeeded or failed.
- ≥ 4 of 5 start a second hole unprompted.
- ≥ 4 of 5 name a discovery they were excited by.

## 7. What a scripted run already shows (for comparison, not a substitute)
`tools/playtest/newcomer.mjs`, guided newcomer, follows the screen. On the strike world (`0000000000b10005`) after step 3:
- **Exploration:** eight rounds of the party, with a second look round the hills.
- **The geologist and the lease:** signs on the B. Hanks, the geologist puts the rock at 400–650 ft, then the lease.
- **Hole 1** plugged at 800 ft. The driller: "the rock was looked for at 400 to 650 ft … and we have not met it".
- **Hole 2** struck oil at 727 ft on 23 April 1890 and was capped, with $50 in hand.
- **Real time:** about 40 seconds, with 1 driller question in all.

On the other four worlds tried, the guided newcomer explored, read and drilled, and failed for reasons the game stated. Failure still dominates the opening; the economic balance report addresses that.
