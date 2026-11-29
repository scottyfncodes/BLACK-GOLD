/**
 * M10a: the oil's way to market. Every producing well on the field, the company's and other
 * operators' alike, sends its oil to the railhead by the same teams. What the teams cannot carry
 * is not produced: the wells are pinched in to what goes out, and oil left in a shared tank is
 * oil a neighbour may draw (the rule of capture is the only cost of pinching a well; no penalty
 * is invented for it). The company may also pinch its own wells, or shut them in.
 *
 * The rate per barrel is a provisional gameplay calibration, not a documented Texas teaming rate
 * (none has been found): a charge per barrel for barrels, loading and the railhead, plus wagon
 * freight by the mile, calibrated so a field at the median distance pays what the old flat rule
 * did (M10-PLAN §7.3, §7b.2). Teams come to a field whose demand persists, and go when it falls.
 *
 * A save made before M10 keeps a standing teamster contract on the old terms (150 bbl a day per
 * well, 20¢ a barrel) for a year from the day it is loaded, or until the player ends it: while it
 * stands, the field plays exactly as it did (a test pins it).
 */
import { fig } from "../../content/economy1890";
import { JEFFERSON_1890, projectKm } from "../../content/geography/jefferson1890";
import type { GameTime } from "../core/time";
import type { GatheringLine } from "./purchaser";

/** Road miles per straight-line mile (estimated: section-line roads round the prairie). */
export const ROAD_FACTOR = fig("haul.roadFactor").value;
const KM_PER_MILE = 1.609;
/** Days for teams to come to (or leave) a field toward what it needs (estimated). */
export const TEAM_LAG_DAYS = fig("teams.lagDays").value;
/** The rate per barrel never rises above this many times its base (estimated). */
export const PRICE_CAP = fig("haul.priceCap").value;
/** Days for the going rate to move to what the field's demand makes it (estimated: news of a scarcity travels). */
export const RATE_LAG_DAYS = fig("haul.rateLagDays").value;
/** The nearest a well is reckoned to the railhead (miles): loading and the last stretch. */
const MIN_ROAD_MILES = 0.5;

export const HAUL = {
  /** Calibrated: a charge per barrel whatever the distance (¢). */
  fixedCents: fig("haul.fixed").value * 100,
  /** Derived from documented wagon freight: per barrel per road mile (¢). */
  perMileCents: fig("haul.perMile").value * 100,
  wagonBbl: fig("wagon.bbl").value,
  milesDay: fig("wagon.milesDay").value,
  /** Teams to be had in a new field before demand draws more (estimated). */
  baseTeams: fig("teams.field").value,
  /** How fast the rate rises when demand outruns the teams (calibrated). */
  elasticity: fig("teams.premium").value,
} as const;

/** The old terms a pre-M10 save keeps for a year: what the teamsters carried from each well, and at what. */
export const OLD_TERMS = { bblPerWellDay: 150, centsPerBbl: 20, days: 365 } as const;

export interface StandingContract {
  bblPerWellDay: number;
  centsPerBbl: number;
  until: GameTime;
}

export interface HaulState {
  /** Teams at work hauling from the field (fractional: an average over the month). */
  teams: number;
  /** A pre-M10 save's standing contract while it runs; null once the field hauls at the going rate. */
  contract: StandingContract | null;
  /** The company's own setting for each of its wells: the share of what it can flow let out (1 open, 0 shut in). */
  choke: Record<string, number>;
  /** The field as it stood yesterday, for the plate: team-days asked and to be had, and the rate's rise. */
  last: { needTeamDays: number; teams: number; share: number; factor: number };
  /** M10b: purchasers' gathering lines, laid, being laid or taken up (absent in saves before M10b). */
  lines?: GatheringLine[];
  /** M10b: the company's wells it sends by the teams though a line could take their oil. */
  byTeams?: Record<string, true>;
  /** M10b: oil each well (anyone's) shipped this month, any way: what a purchaser judges a field by. */
  monthShipped?: Record<string, number>;
  /** M10b: a field a purchaser is watching, and how many month-ends it has kept shipping enough. */
  candidate?: { x: number; y: number; months: number } | null;
  nextLine?: number;
  /** Analysis only (harnesses): no purchaser lays a line. Never set by the game. */
  noLines?: boolean;
}

export const newHaulState = (contract: StandingContract | null = null): HaulState => ({
  teams: HAUL.baseTeams,
  contract,
  choke: {},
  last: { needTeamDays: 0, teams: HAUL.baseTeams, share: 1, factor: 1 },
});

const RAIL = JEFFERSON_1890.lines.filter((l) => l.kind === "railroad").map((l) => l.points.map((p) => projectKm(JEFFERSON_1890, p)));

/** The nearest point of the railroad (km), as the county map draws it: where a field's wagons go. */
export function railPoint(x: number, y: number): { x: number; y: number } {
  let best = Infinity, at = { x, y };
  for (const line of RAIL) for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i]!, b = line[i + 1]!, dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const px = a.x + t * dx, py = a.y + t * dy, d = Math.hypot(x - px, y - py);
    if (d < best) { best = d; at = { x: px, y: py }; }
  }
  return at;
}

/** Straight-line distance to the railroad (km). */
export function railKm(x: number, y: number): number {
  const p = railPoint(x, y);
  return Math.hypot(x - p.x, y - p.y);
}

/** Road miles from a place to the railhead. */
export const roadMiles = (x: number, y: number): number => Math.max(MIN_ROAD_MILES, (railKm(x, y) / KM_PER_MILE) * ROAD_FACTOR);

/** The base rate per barrel from a place, before any rise for want of teams (¢). */
export const baseRateCents = (x: number, y: number): number => HAUL.fixedCents + HAUL.perMileCents * roadMiles(x, y);

/** Team-days one barrel takes from a place: there and back, a wagon's load at a time. */
export const teamDaysPerBbl = (x: number, y: number): number => (2 * roadMiles(x, y)) / (HAUL.milesDay * HAUL.wagonBbl);

/** How much the rate rises when the field asks more of the teams than there are. */
export const rateFactor = (needTeamDays: number, teams: number): number =>
  Math.min(PRICE_CAP, 1 + HAUL.elasticity * Math.max(0, needTeamDays / Math.max(1, teams) - 1));

/** What the teams can carry of what is asked: the share each well gets when they are short. */
export const haulShare = (needTeamDays: number, teams: number): number => (needTeamDays > teams ? teams / needTeamDays : 1);

/** The going rate's rise moves toward what today's demand makes it, over days. */
export const nextFactor = (factor: number, needTeamDays: number, teams: number): number => factor + (rateFactor(needTeamDays, teams) - factor) / RATE_LAG_DAYS;

/**
 * Nobody hauls oil for more than it fetches: a well whose haul at the going rate would cost as much
 * as its barrel brings at the railhead, after the landowner's eighth, waits in the ground.
 */
export const worthHauling = (rateCents: number, priceCents: number, royalty = 1 / 8): boolean => rateCents < priceCents * (1 - royalty);

/** The teams drift toward what the field needs, never below the town's own. */
export const nextTeams = (teams: number, needTeamDays: number): number => teams + (Math.max(HAUL.baseTeams, needTeamDays) - teams) / TEAM_LAG_DAYS;

/** What hauling from a place would come to today, for a company deciding where to lease and drill (public facts only). */
export function haulQuote(x: number, y: number, haul: HaulState | null): { miles: number; cents: number; baseCents: number; teams: number; short: boolean } {
  const factor = haul ? haul.last.factor : 1;
  const base = baseRateCents(x, y);
  return { miles: roadMiles(x, y), baseCents: base, cents: base * factor, teams: haul ? haul.last.teams : HAUL.baseTeams, short: !!haul && haul.last.share < 1 };
}
