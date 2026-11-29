/**
 * What the other operators decide, and on what: only public facts. A strike draws them, the
 * nearer the better; a run of dry holes around it cools them; the county's printed hills catch
 * their eye; they offset the wells they hear of and avoid ground already leased or drilled.
 * They never see the ground below: lint forbids this module any truth (eslint.config.js), and
 * a rival's well finds whatever is there only when it is drilled (sim/hidden/rivals.ts).
 * Imports no truth.
 */
import { SURVEYS, insidePoly } from "../../content/geography/surveys";
import { fig } from "../../content/economy1890";
import type { PrintedMap } from "../surface/print";
import { MINUTES_PER_DAY, type GameTime } from "../core/time";
import type { Contractor, PublicWell, RivalLease, WaitingVenture } from "./types";

/** How the Rush behaves (provisional gameplay values: measured, not balanced). */
export const RUSH = {
  /** How fast the excitement of a strike fades (days, e-folding). */
  fadeDays: 240,
  /** A gas strike draws less than oil: gas has no buyer. */
  gasWeight: 0.3,
  /** Each dry hole within this distance of a strike (km) cools the field by this much. */
  dryKm: 2.5,
  dryCooling: 0.15,
  /** The chance a day that a new rival well is spudded, per unit of excitement, and its cap. */
  perDay: 0.06,
  maxPerDay: 0.5,
  /**
   * At most this many rival wells in all (a bound on the simulation's work). How many drill at once
   * is no longer a cap: it is the contractors' rigs in the county (contract-market step 2; the old
   * calibrated `maxActive` of 6 is retired).
   */
  maxWells: 60,
  /** The chance a new well is a newcomer's rather than an operator already in the field. */
  newcomer: 0.4,
  /** A rival lease runs a year, and is held while the operator has a well drilling or producing on it. */
  leaseDays: 365,
} as const;

/** Fictional operators of the period (real places, fictional people and companies). */
export const OPERATORS = [
  "the Gulf Coast Oil Co.", "the Neches Valley Oil Co.", "the Sabine Petroleum Co.", "Hardesty & Pruett",
  "the Jefferson County Oil Co.", "Bledsoe Brothers", "the Calcasieu Oil Co.", "the Texas & Louisiana Oil Co.",
  "Ware, Dugat & Co.", "the Beaumont Pioneer Oil Co.",
] as const;

/**
 * How fast a hole is made, as every operator and contractor in Beaumont reckons it (and as the
 * cheap resolution of other operators' holes makes them): rigging up, then feet a day. Calibrated.
 */
export const HOLE = { rigUpDays: 3, ftPerDay: 35 } as const;

/** Contractors' rigs (contract-market step 2; estimated values, economy1890.ts). */
export const RIGS = {
  /** Ventures must have waited this long for a rig before a contractor sends one to the county. */
  demandDays: fig("rig.demandDays").value,
  /** A rig comes in by rail this long after it is sent. */
  railDays: fig("rig.railDays").value,
  /** A venture that has waited this long for a rig gives its lease up. */
  ventureWaitDays: fig("rig.ventureWaitDays").value,
} as const;

/** Fictional drilling contractors of the period (no contractor is in the county before a strike). */
export const CONTRACTORS = [
  "Hollister & Pike", "the Trinity Well Co.", "Lindqvist Brothers", "Dorsey & Tate", "the Ohio Well & Supply Co.",
  "Maddox & Sons", "the Brazos Drilling Co.", "Crane & Whitlock", "Ostrander Brothers", "the Lone Star Well Co.",
] as const;

/** The k-th contractor to come to the county (from 0): the names in turn, then their second outfits. */
export function contractorName(k: number): string {
  const name = CONTRACTORS[k % CONTRACTORS.length]!;
  const round = Math.floor(k / CONTRACTORS.length);
  return round === 0 ? name : `${name} (outfit No. ${round + 1})`;
}

/** The oldest waiting venture, if any has waited long enough to draw a rig to the county. */
export function unmetDemand(waiting: readonly WaitingVenture[], now: GameTime): boolean {
  return waiting.length > 0 && now - waiting[0]!.since >= RIGS.demandDays * MINUTES_PER_DAY;
}

/** A contractor whose rig is in the county now (it has not shipped out). */
export const present = (c: Contractor) => !c.left;

/** The first idle rig in the county, in the order the contractors came (first come, first hired). */
export function idleRig(contractors: readonly Contractor[]): Contractor | undefined {
  return contractors.find((c) => present(c) && c.wellId === null);
}

/** Ventures formed a day at the field's present excitement (the Rush's own rate). */
export const venturesPerDay = (heat: number) => (heat <= 0 ? 0 : Math.min(RUSH.maxPerDay, RUSH.perDay * heat));

/** How much the field draws operators now: strikes, fading with time, cooled by dry holes around them. */
export function excitement(wells: readonly PublicWell[], now: GameTime): number {
  let heat = 0;
  for (const s of wells) {
    if (s.result === "dry") continue;
    const age = Math.max(0, now - s.t) / MINUTES_PER_DAY;
    const fresh = Math.exp(-age / RUSH.fadeDays) * (s.result === "oil" ? 1 : RUSH.gasWeight);
    const dry = wells.filter((d) => d.result === "dry" && d.t >= s.t && Math.hypot(d.x - s.x, d.y - s.y) <= RUSH.dryKm).length;
    heat += fresh * Math.max(0, 1 - RUSH.dryCooling * dry);
  }
  return heat;
}

export interface SiteChoice {
  surveyId: string;
  x: number;
  y: number;
}

/**
 * Where an operator would put its next well, from public facts: around the oil strikes (offsets
 * at a few hundred yards to a mile), on printed hills near them, away from dry holes, never on
 * ground the company or another operator holds, never on top of an existing well.
 */
export function chooseSite(
  args: { wells: readonly PublicWell[]; allWells: readonly { x: number; y: number }[]; print: PrintedMap; companyLeased: readonly string[]; rivalLeases: readonly RivalLease[]; operator: string },
  rand: () => number,
): SiteChoice | null {
  const strikes = args.wells.filter((w) => w.result === "oil");
  if (!strikes.length) return null;
  const candidates: (SiteChoice & { weight: number })[] = [];
  const consider = (x: number, y: number, near: { x: number; y: number }, bonus: number) => {
    const s = SURVEYS.find((v) => insidePoly(v.poly, x, y));
    if (!s || args.companyLeased.includes(s.id)) return;
    const holder = args.rivalLeases.find((l) => l.surveyId === s.id);
    if (holder && holder.operator !== args.operator) return;
    if (args.allWells.some((w) => Math.hypot(w.x - x, w.y - y) < 0.25)) return;
    const dryNear = args.wells.filter((w) => w.result === "dry" && Math.hypot(w.x - x, w.y - y) < 0.6).length;
    const d = Math.hypot(x - near.x, y - near.y);
    candidates.push({ surveyId: s.id, x, y, weight: (bonus * Math.exp(-d / 0.8)) / (1 + 3 * dryNear) });
  };
  for (const s of strikes) {
    for (const r of [0.35, 0.7, 1.1, 1.5]) for (let a = 0; a < 8; a++) consider(s.x + Math.cos((a * Math.PI) / 4) * r, s.y + Math.sin((a * Math.PI) / 4) * r, s, 1);
    for (const h of args.print.hills) if (Math.hypot(h.x - s.x, h.y - s.y) < 3) consider(h.x, h.y, s, 1.2);
  }
  const total = candidates.reduce((a, c) => a + c.weight, 0);
  if (total <= 0) return null;
  let pick = rand() * total;
  for (const c of candidates) { pick -= c.weight; if (pick <= 0) return { surveyId: c.surveyId, x: c.x, y: c.y }; }
  const last = candidates[candidates.length - 1]!;
  return { surveyId: last.surveyId, x: last.x, y: last.y };
}
