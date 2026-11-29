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

/** A rival well's fortunes (provisional): how often the hole is lost; how fast it is made is the county's public reckoning (HOLE). */
export const RIVAL = { lossChance: 0.15, ftPerDay: HOLE.ftPerDay, rigUpDays: HOLE.rigUpDays } as const;

export interface RivalOutcome {
  result: "oil" | "gas" | "dry";
  depthFt: number;
  days: number;
  /** The hole was lost (stuck tools, a crooked hole, caving): it ended dry short of what it could afford. */
  lost: boolean;
}

/**
 * Resolve a rival well at (x, y): it goes no deeper than its venture can afford (`maxFt`, worked out
 * from its capital and its contract's terms outside this module), and two uniform draws decide its
 * luck with the hole and where it was lost.
 */
export function resolveRival(seed: string, x: number, y: number, maxFt: number, luck: number, lostAt: number): RivalOutcome {
  const col = columnAt(generateGeology(seed), x, y, Math.ceil(ftToM(maxFt)));
  // Only pay its venture can reach (the column is read to the whole metre past it; step 3: no foot unpaid for).
  const hc = col.find((iv) => (iv.fluid === "oil" || iv.fluid === "gas") && mToFt(iv.top) <= maxFt);
  const salt = col.find((iv) => iv.lithology === "salt");
  let result: RivalOutcome["result"] = "dry";
  let depthFt = maxFt;
  if (hc && (!salt || hc.top < salt.top)) { result = hc.fluid === "oil" ? "oil" : "gas"; depthFt = mToFt(hc.top); }
  else if (salt) depthFt = Math.min(maxFt, mToFt(salt.top) + 20);
  const lost = luck < RIVAL.lossChance;
  if (lost) { result = "dry"; depthFt = depthFt * (0.3 + 0.6 * lostAt); }
  depthFt = Math.round(depthFt);
  return { result, depthFt, days: Math.ceil(RIVAL.rigUpDays + depthFt / RIVAL.ftPerDay), lost };
}
