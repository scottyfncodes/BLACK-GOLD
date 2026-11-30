/**
 * HIDDEN. What another operator's well finds: decided by the ground when it is spudded, and kept
 * here (in the hidden field) until the day it is known. Rival wells are resolved cheaply, a depth
 * and an outcome, not drilled tick by tick. They meet the same ground as the company: the first
 * oil or gas above the depth they can afford, or salt (where any driller stops), or nothing; and
 * some are lost to the hole, as the company's are. Only sim/ may import this (lint-enforced).
 */
import { generateGeology, columnAt } from "../geology/truth/model";
import { ftToM, mToFt } from "../math/units";
import { HOLE } from "../rush/decide";
import { runningProfile, RUN_STEP_FT } from "./quicksand";

/**
 * Step 5.2: other operators' holes are drilled under the same practice as the company's (the full
 * engine with drilling/pace.ts: bailing every few feet, Sunday rest, breakdowns, sticking), resolved
 * rather than ticked. How long they take and where they are lost are drawn from that model's own
 * measured behaviour on other operators' own sites: 595 sites taken by the Rush on the strike worlds,
 * each drilled by the full engine to 1,800 ft, the driller's judgement trusted
 * (tools/analysis/equivalence.harness.ts). Fitted on the even-numbered worlds; checked on the odd
 * (docs/investigations/step5.2-validation.md). Refitted for P0 (sticking by the foot drilled where it comes with
 * making hole). Before step 5.2: a flat 35 ft a day and a flat 15% lost.
 */
export const RIVAL = {
  rigUpDays: HOLE.rigUpDays,
  /**
   * Chance of losing the hole, per 1,000 ft drilled, by depth: in the engine a hole is given up after
   * its third sticking past saving or when running sand stops it, so the risk grows with depth. Above
   * 600 ft it depends on running sand: `running` once more than 50 ft of it has been passed.
   */
  hazardPer1000Ft: [
    { toFt: 600, clean: 0.24, running: 1.23 },
    { toFt: 1200, clean: 0.49, running: 0.49 },
    { toFt: 1500, clean: 1.12, running: 1.12 },
    { toFt: Infinity, clean: 2.49, running: 2.49 },
  ],
  /** Elapsed ft a day after rig-up, deciles: holes finished above 1,200 ft; deeper; and holes lost. */
  paceShallow: [19.5, 26.9, 27.7, 28.4, 29.4, 29.5, 30.0, 30.6, 31.8, 32.9, 36.5],
  paceDeep: [16.1, 17.1, 17.7, 18.9, 22.6, 23.6, 24.4, 25.4, 27.0, 28.1, 30.1],
  paceLost: [11.3, 16.7, 19.6, 22.5, 23.4, 25.1, 25.9, 26.9, 27.9, 29.3, 33.2],
} as const;

/** Running sand of this strength counts as running (as in the engine's reading of the ground), and this much of it passed marks a hole as in it. */
const RUNNING = { strength: 0.35, passedFt: 50 } as const;

/** A value from a decile table at uniform draw u (linear between deciles). */
function fromDeciles(t: readonly number[], u: number): number {
  const x = Math.min(0.999999, Math.max(0, u)) * (t.length - 1);
  const i = Math.floor(x);
  return t[i]! + (t[i + 1]! - t[i]!) * (x - i);
}

/** Where the hole is lost, if before `toFt`: the depth at which the accumulated risk passes a draw (u); null if it is not. */
function lostDepth(seed: string, x: number, y: number, toFt: number, u: number, within: number): number | null {
  const prof = runningProfile(seed, x, y);
  const need = -Math.log(1 - Math.min(0.999999, Math.max(0, u)));
  let risk = 0, passed = 0;
  for (let d = 0; d < toFt; d += RUN_STEP_FT) {
    const i = d / RUN_STEP_FT;
    if ((prof[i] ?? 0) > RUNNING.strength) passed += RUN_STEP_FT;
    const band = RIVAL.hazardPer1000Ft.find((b) => d < b.toFt)!;
    const step = Math.min(RUN_STEP_FT, toFt - d);
    const h = ((passed > RUNNING.passedFt ? band.running : band.clean) / 1000) * step;
    if (risk + h >= need) return d + step * Math.min(1, Math.max(0, within));
    risk += h;
  }
  return null;
}

export interface RivalOutcome {
  result: "oil" | "gas" | "dry";
  depthFt: number;
  days: number;
  /** The hole was lost (stuck tools, a crooked hole, caving): it ended dry short of what it could afford. */
  lost: boolean;
}

/**
 * Resolve a rival well at (x, y): it goes no deeper than its venture can afford (`maxFt`, worked out
 * from its capital and its contract's terms outside this module); `luck` decides whether and where
 * the hole is lost (against the risk the ground puts on each foot), `lostAt` where within the step,
 * and `pace` how fast it went. By the day (`maxDays`, what its money buys) the hole stops when its days run out.
 */
export function resolveRival(seed: string, x: number, y: number, maxFt: number, luck: number, lostAt: number, pace: number, maxDays: number | null = null): RivalOutcome {
  const col = columnAt(generateGeology(seed), x, y, Math.ceil(ftToM(maxFt)));
  // Only pay its venture can reach (the column is read to the whole metre past it; step 3: no foot unpaid for).
  const hc = col.find((iv) => (iv.fluid === "oil" || iv.fluid === "gas") && mToFt(iv.top) <= maxFt);
  const salt = col.find((iv) => iv.lithology === "salt");
  let result: RivalOutcome["result"] = "dry";
  let depthFt = maxFt;
  if (hc && (!salt || hc.top < salt.top)) { result = hc.fluid === "oil" ? "oil" : "gas"; depthFt = mToFt(hc.top); }
  else if (salt) depthFt = Math.min(maxFt, mToFt(salt.top) + 20);
  const at = lostDepth(seed, x, y, depthFt, luck, lostAt);
  const lost = at !== null;
  if (lost) { result = "dry"; depthFt = Math.max(1, at); }
  depthFt = Math.round(depthFt);
  const ftPerDay = fromDeciles(lost ? RIVAL.paceLost : depthFt >= 1200 ? RIVAL.paceDeep : RIVAL.paceShallow, pace);
  // By the day the venture's money buys days, not feet (it planned its depth on the county's reckoning):
  // when the days run out the hole stops where it is, short of what it was going for.
  if (maxDays !== null && Math.ceil(RIVAL.rigUpDays + depthFt / ftPerDay) > maxDays) {
    const reach = Math.max(0, Math.floor((maxDays - RIVAL.rigUpDays) * ftPerDay - 1e-6));
    if (reach < depthFt) { depthFt = reach; if (!lost) result = "dry"; }
  }
  return { result, depthFt, days: Math.max(RIVAL.rigUpDays, Math.ceil(RIVAL.rigUpDays + depthFt / ftPerDay)), lost };
}
