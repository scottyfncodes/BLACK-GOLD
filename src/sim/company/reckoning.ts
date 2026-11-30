/**
 * Step 5.2 P1: the driller's reckoning. What a hole of the company's should take to reach its target,
 * what that costs, and how far the money goes: worked from what the company knows (the hole's own
 * pace, the geologist's reading or the depth the company has set, the day rate, the cash and the
 * bank's room), never from the ground's hidden truth. A presentation of figures the game already has
 * [G]; the prior pace before a hole has shown its own is Carll's elapsed figure for Dennis No. 1
 * (1,719 ft in 66 days, about 26 ft a day; docs/research/contracting-1876-1903.md §4) [D].
 */

/** Ft a calendar day, Sundays and delays included, before this hole has shown its own pace [D: Carll, about 26]. */
export const PRIOR_FT_PER_DAY = 25;
/** The hole's own pace is used once it has this many feet and calendar days of drilling behind it. */
const OWN_PACE_MIN_FT = 60, OWN_PACE_MIN_DAYS = 3;

export interface ReckoningInput {
  depthFt: number;
  /** Calendar days since the derrick was up (0 while rigging). */
  drillingDays: number;
  /** Days of rig-up still to come (0 once up). */
  rigUpDaysLeft: number;
  /** The depth the company has said to stop at, if any. */
  stopAtFt: number | null;
  /** The geologist's reading of where the rock lies, if one was made. */
  expect: { lo: number; hi: number | null } | null;
  /** The day rate (cents) and what the company can spend: cash in hand and the bank's room (cents). */
  dayCents: number;
  cashCents: number;
  creditCents: number;
  /**
   * Pipe and fishing: the next string when the open sand calls for one; fishing as the hole has needed it,
   * or before it has a record, at the county's practice (about 2.1 jobs a thousand feet [M]).
   */
  pipe: { set: number; left: number; openSandFt: number; nextName: string | null; centsPerFt: (k: number) => number };
  fishing: { jobs: number; centsEach: number };
}

/** The county's practice before a hole has its own record: fishing jobs a foot [M, step 5.2 pace probe]. */
export const PRIOR_FISH_PER_FT = 2.13 / 1000;
/** A hole's own record counts once it is this deep. */
const OWN_RECORD_MIN_FT = 300;

export interface Reckoning {
  /** The pace reckoned on (ft a calendar day) and where it comes from. */
  paceFtDay: number;
  paceFrom: "this hole" | "the usual pace";
  /** What the hole is going for, if anything: the depth set, or the reading's range. */
  target: { kind: "set" | "reading"; loFt: number; hiFt: number } | null;
  /** Calendar days and cost (cents) to the near and far end of the target (null without a target). */
  daysLo: number | null;
  daysHi: number | null;
  costLoCents: number | null;
  costHiCents: number | null;
  /** The next string of pipe, when pipe is counted in the cost. */
  pipe: string | null;
  /** How long the cash in hand lasts at the day rate (days), as the clock bar counts it. */
  cashDays: number;
  /** How long the money lasts at the day rate: cash, then the bank's room. Days and the feet they make. */
  runwayDays: number;
  runwayFt: number;
  /** True when the money runs out short of the middle of the target. */
  short: boolean;
}

export function reckon(i: ReckoningInput): Reckoning {
  const own = i.depthFt >= OWN_PACE_MIN_FT && i.drillingDays >= OWN_PACE_MIN_DAYS;
  const pace = own ? Math.max(5, i.depthFt / i.drillingDays) : PRIOR_FT_PER_DAY;
  const target = i.stopAtFt !== null && i.stopAtFt > i.depthFt
    ? { kind: "set" as const, loFt: i.stopAtFt, hiFt: i.stopAtFt }
    : i.expect && (i.expect.hi ?? i.expect.lo + 300) > i.depthFt
      ? { kind: "reading" as const, loFt: Math.max(i.depthFt, i.expect.lo), hiFt: i.expect.hi ?? i.expect.lo + 300 }
      : null;
  const daysTo = (ft: number) => i.rigUpDaysLeft + Math.max(0, ft - i.depthFt) / pace;
  const ownRecord = i.depthFt >= OWN_RECORD_MIN_FT;
  // Pipe as the driller reckons it: the next string when open sand calls for one now (a hole's earlier
  // casing is no guide to its later: casing goes where the shallow sands are; measured, step 5.2 P1).
  // Fishing: as the hole has needed it, once it has a record; the county's practice before.
  const fishPerFt = ownRecord ? i.fishing.jobs / i.depthFt : PRIOR_FISH_PER_FT;
  /** Pipe and fishing to a depth (cents): the strings expected (at least one when open sand calls for it), each seated midway. */
  const stringsTo = (ft: number) => (i.pipe.openSandFt >= 40 && i.pipe.left > 0 && ft > i.depthFt ? 1 : 0);
  const extrasTo = (ft: number) => {
    const more = Math.max(0, ft - i.depthFt);
    const strings = stringsTo(ft);
    const seat = (i.depthFt + ft) / 2;
    let pipe = 0;
    for (let k = 0; k < Math.ceil(strings); k++) pipe += Math.min(1, strings - k) * seat * i.pipe.centsPerFt(i.pipe.set + k);
    return pipe + fishPerFt * more * i.fishing.centsEach;
  };
  const costTo = (ft: number) => Math.round(daysTo(ft) * i.dayCents + extrasTo(ft));
  const money = Math.max(0, i.cashCents) + Math.max(0, i.creditCents);
  const runwayDays = i.dayCents > 0 ? money / i.dayCents : Infinity;
  const runwayFt = Math.max(0, runwayDays - i.rigUpDaysLeft) * pace;
  let short = false;
  if (target) {
    const mid = (target.loFt + target.hiFt) / 2;
    short = money < costTo(mid);
  }
  return {
    paceFtDay: pace,
    paceFrom: own ? "this hole" : "the usual pace",
    target,
    daysLo: target ? daysTo(target.loFt) : null,
    daysHi: target ? daysTo(target.hiFt) : null,
    costLoCents: target ? costTo(target.loFt) : null,
    costHiCents: target ? costTo(target.hiFt) : null,
    pipe: target && i.pipe.nextName && stringsTo(target.hiFt) > 0 ? i.pipe.nextName : null,
    cashDays: i.dayCents > 0 ? Math.max(0, i.cashCents) / i.dayCents : Infinity,
    runwayDays,
    runwayFt,
    short,
  };
}
