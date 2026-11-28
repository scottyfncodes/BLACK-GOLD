/**
 * Why the company failed, told from its own records only: the books, its wells, its driller's
 * counsel and what it had learned. It separates what the money did, the choices that cost the
 * most, and what the ground showed, and it never says what the company could not have known:
 * whether there was oil within reach, or where.
 */
import type { Snapshot } from "../app/runtime";
import { readSpot, risesOf, wholeFeet, type Well } from "../sim";

const usd = (cents: number) => "$" + Math.round(cents / 100).toLocaleString("en-US");
const ft = (n: number) => wholeFeet(n).toLocaleString("en-US");
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

export interface EndAccount {
  money: string[];
  choices: string[];
  ground: string[];
}

/** Ended because the money was gone (the rig's own words for it). */
const endedForMoney = (w: Well) => !!w.outcome?.startsWith("The money is gone");

export function endAccount(snap: Snapshot): EndAccount {
  const wells: Well[] = snap.ops.well ? [...snap.ops.past, snap.ops.well] : [...snap.ops.past];
  const ev = snap.knowledge.evidence;
  const entries = snap.ops.ledger.entries;
  const money: string[] = [], choices: string[] = [], ground: string[] = [];

  // The money: where it went, and the costs a player can act on.
  const fishing = entries.filter((e) => /^(Fishing|Swaging) job/.test(e.memo));
  const fishingCents = fishing.reduce((a, e) => a - e.lines.filter((l) => l.account === "cash").reduce((b, l) => b + l.cents, 0), 0);
  if (fishing.length) money.push(`${fishing.length} fishing job${fishing.length > 1 ? "s" : ""} on stuck tools cost ${usd(fishingCents)}, and the rig time lost with them.`);
  for (const w of wells.filter(endedForMoney)) money.push(`The ${w.name} was abandoned at ${ft(w.depthFt)} ft when the money ran out, not because the hole was finished.`);
  if (snap.ops.debt > 0) money.push(`The company owes the bank ${usd(Math.ceil(snap.ops.debt) * 100)}.`);

  // The choices that cost most, as the company could see them at the time.
  for (const w of wells) {
    // What the company expected of the rock when it spudded: its evidence up to that day only.
    const expect = readSpot(ev.filter((e) => e.t < w.spudAt), w.x, w.y).expect;
    if (expect && endedForMoney(w)) {
      const [lo, hi] = expect.rockFt;
      const window = hi === null ? `deeper than ${ft(lo)} ft` : `at ${ft(lo)} to ${ft(hi)} ft`;
      if (w.depthFt < lo) choices.push(`The ${w.name} stopped at ${ft(w.depthFt)} ft, short of where the company looked for rock (${window}): it was never deep enough to answer the question it was drilled for.`);
      else if (hi === null || w.depthFt <= hi) choices.push(`The ${w.name} stopped at ${ft(w.depthFt)} ft, inside the depths where the company looked for rock (${window}), with no rock met: the question it was drilled for was left open.`);
    }
    const u = w.unheeded ?? {};
    const pipe = (u.case ?? 0) + (u.drive ?? 0);
    if (pipe) choices.push(`On the ${w.name} the driller advised running pipe ${times(pipe)}, and it was not run.`);
    if (u.fish) choices.push(`On the ${w.name} his advice on stuck tools went unanswered ${times(u.fish)}.`);
    const stop = (u.quit ?? 0) + (u.decide ?? 0) + (u.abandon ?? 0) + (u.stalled ?? 0);
    if (stop) choices.push(`On the ${w.name} he counselled stopping ${times(stop)}, and the hole went on.`);
  }

  // The ground, only as far as the company's holes proved it.
  const rises = risesOf(ev, snap.print);
  const printed = rises.filter((r) => r.from === "printed");
  const tested = printed.filter((r) => r.status !== "untested");
  const oil = wells.some((w) => w.status === "gusher" && w.outcome?.startsWith("OIL"));
  if (wells.length) ground.push(`${wells.length} hole${wells.length > 1 ? "s" : ""}, the deepest to ${ft(Math.max(...wells.map((w) => w.depthFt)))} ft; ${oil ? "oil was found" : "none found oil"}. ${tested.length} of the ${printed.length} rise${printed.length === 1 ? "" : "s"} on the county map ${tested.length === 1 ? "was" : "were"} drilled near.`);
  const rock = wells.filter((w) => ev.some((e) => e.kind === "sample" && e.wellId === w.id && e.lith === "rock"));
  if (wells.length) ground.push(rock.length ? `Rock was met in ${rock.map((w) => `the ${w.name}`).join(" and ")}.` : "No hole of the company's met rock.");
  ground.push("Whether oil lay within reach of these tools anywhere in this country, the company never learned. Some country holds none at all; some holds it where no hole of the company's went.");
  return { money, choices, ground };
}
