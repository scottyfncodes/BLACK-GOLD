/**
 * M10b: the purchaser's gathering line. In the 1890s–1900s it was the purchaser, not the producer,
 * who laid gathering lines and tankage (Cullinan at Corsicana, 1897–98; Guffey, the Texas Company
 * and Security on the Gulf Coast; docs/research/m10-primary-sources.md §4), and it did so when a
 * field's oil was worth carrying. Here a purchasing company lays a line from a field to the
 * railroad when the field's own shipments (everyone's, public) would pay for it; any well within its
 * reach may run oil to it at the purchaser's tariff; it is taken up when the field's runs dwindle.
 * Nothing here is laid for the company's sake, and nothing guarantees a line will come.
 *
 * Documented (Oil Investors' Journal 1903–05, Mineral Resources 1901–04): the tariff by distance
 * (5¢ for a short run, rising with the miles), 5¢ to load cars, storage at 1¢ a barrel a month,
 * 3% deducted for sediment, and what lines cost to lay. Estimated, and said so: how the purchaser
 * judges a field (the payback it asks, how far it expects output to fall), a line's reach, how long
 * it takes to lay, and when it gives up a field. See economy1890.ts for each figure's standing.
 */
import { fig } from "../../content/economy1890";
import { roadMiles } from "./haul";
import type { GameTime } from "../core/time";

export const LINE = {
  /** Documented: a short run's tariff (¢ a barrel), and the rise per mile beyond (a proposed 1905 Texas bill's form). */
  tariffBaseCents: fig("line.tariffBase").value * 100,
  tariffFreeMiles: fig("line.tariffFreeMiles").value,
  tariffPerMileCents: fig("line.tariffPerMile").value * 100,
  /** Documented: loading oil on railroad cars (¢ a barrel). */
  loadingCents: fig("line.loading").value * 100,
  /** Documented: storage in the purchaser's tanks (¢ a barrel a month). */
  storageCentsMonth: fig("line.storage").value * 100,
  /** Documented: the share of each barrel run deducted for dirt and sediment. */
  sediment: fig("line.sediment").value,
  /** Derived from documented totals: what laying a line cost, a mile ($). */
  costPerMile: fig("line.costPerMile").value,
  /** Documented order of magnitude: what a small line carries a day (bbl). */
  capacityBbl: fig("pipe.capacity").value,
  /** Estimated: how far from its field end a line gathers (km). */
  reachKm: fig("line.reachKm").value,
  /** Estimated: the purchaser wants its line paid for within this many years of the field's runs. */
  paybackYears: fig("line.paybackYears").value,
  /** Estimated: the share of today's runs the purchaser expects, on average, over those years (fields fall off). */
  expectShare: fig("line.expectShare").value,
  /** Estimated: months a field must keep shipping enough before a line is laid. */
  provenMonths: fig("line.provenMonths").value,
  /** Estimated from "11 miles … in two weeks' time" (THC marker): days to lay, and days a mile. */
  layDays: fig("line.layDays").value,
  layDaysPerMile: fig("line.layDaysPerMile").value,
  /** Estimated: a month's runs below which the line does not pay its keep (bbl), and how many such months end it. */
  upkeepBblMonth: fig("line.upkeepBblMonth").value,
  slowMonthsToTakeUp: fig("line.slowMonthsToTakeUp").value,
} as const;

/** Purchasing companies of the game's own making (no real firm is named). */
export const PURCHASERS = ["the Neches Pipe Line Company", "the Sabine Crude Purchasing Company", "the Beaumont Oil and Pipe Line Company", "the Gulf Prairie Gathering Company"] as const;

export interface GatheringLine {
  id: string;
  name: string;
  /** The field end (km) and the railroad end. */
  x: number;
  y: number;
  railX: number;
  railY: number;
  /** Road miles of the run, which set its tariff. */
  miles: number;
  /** Laid on this day; carries oil from openAt; taken up (null while it stands). */
  laidAt: GameTime;
  openAt: GameTime;
  takenUpAt: GameTime | null;
  /** What it cost the purchaser ($), public in Beaumont. */
  costDollars: number;
  /** Barrels run this month and last; months in a row below its keep. */
  monthRunsBbl: number;
  lastMonthRunsBbl: number;
  slowMonths: number;
  /** Its opening has been told to the company. */
  opened?: boolean;
}

/** The tariff for a run of these road miles (¢ a barrel). */
export const tariffCents = (miles: number): number => LINE.tariffBaseCents + LINE.tariffPerMileCents * Math.max(0, miles - LINE.tariffFreeMiles);

/** Everything a barrel run to a line costs before sale, but the sediment deduction (¢): tariff and loading. */
export const lineCentsPerBbl = (line: Pick<GatheringLine, "miles">): number => tariffCents(line.miles) + LINE.loadingCents;

/** A line that carries oil today. */
export const lineOpen = (l: GatheringLine, t: GameTime): boolean => l.takenUpAt === null && t >= l.openAt;

/** The line, laid or being laid and not taken up, whose reach a place is in (the nearest), if any. */
export function lineFor(lines: readonly GatheringLine[] | undefined, x: number, y: number): GatheringLine | null {
  let best: GatheringLine | null = null, d = Infinity;
  for (const l of lines ?? []) {
    if (l.takenUpAt !== null) continue;
    const k = Math.hypot(l.x - x, l.y - y);
    if (k <= LINE.reachKm && k < d) { best = l; d = k; }
  }
  return best;
}

/**
 * Whether a field shipping this many barrels a day, this far from the railroad, is worth a line to a
 * purchaser: the tariff and loading on the share of today's runs it expects, over its payback years,
 * against what the line costs. Public figures only.
 */
export function worthALine(bblPerDay: number, x: number, y: number): { worth: boolean; costDollars: number; miles: number; yearlyDollars: number } {
  const miles = roadMiles(x, y);
  const costDollars = Math.round(LINE.costPerMile * miles);
  const yearlyDollars = (bblPerDay * 365 * LINE.expectShare * (tariffCents(miles) + LINE.loadingCents)) / 100;
  return { worth: yearlyDollars * LINE.paybackYears >= costDollars, costDollars, miles, yearlyDollars };
}

/** What a barrel run to a line costs in all, at this year's price, sediment included (¢): for quotes. */
export const lineAllInCents = (line: Pick<GatheringLine, "miles">, priceCents: number): number =>
  lineCentsPerBbl(line) + LINE.storageCentsMonth / 2 + LINE.sediment * priceCents;
