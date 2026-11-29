/**
 * The Rush (M8b): other operators come when oil comes in, and their wells are part of the world.
 * Everything here is public: what anyone in Beaumont could see or hear. A rival's derrick going
 * up, its well coming in or being abandoned, its leases. A rival well's outcome is hidden until
 * it is known (sim/hidden/rivals.ts keeps it); this state only ever holds what has happened.
 * Imports no truth.
 */
import type { GameTime } from "../core/time";
import type { Driller, DrillerRecord } from "../company/crew";

export type RivalStatus = "drilling" | "oil" | "gas" | "dry";

export interface RivalWell {
  id: string;
  /** "The Gulf Coast Oil Co.'s No. 2" */
  name: string;
  operator: string;
  surveyId: string;
  x: number;
  y: number;
  spudAt: GameTime;
  /**
   * When it was known to have finished: null while it is drilling. Public only once reached.
   * (Before schema 11 this held the finishing time from the spud, which encoded the hidden depth
   * the hole would end at; the finishing time now lives only in the scheduled event.)
   */
  knownAt: GameTime | null;
  status: RivalStatus;
  /** The depth it ended at, once known. */
  depthFt: number | null;
}

export interface RivalLease {
  surveyId: string;
  operator: string;
  since: GameTime;
  until: GameTime;
}

/**
 * A drilling contractor in the county, with one rig and its crew (step 2 of the contract market).
 * Public: a rig unloaded at the depot, a derrick going up with it, are seen in Beaumont. What it
 * is drilling is public; when that hole will end is not (the rig is freed by the well's end).
 */
export interface Contractor {
  id: string;
  /** "Hollister & Pike" */
  name: string;
  /** When its rig came into the county. */
  arrivedAt: GameTime;
  /** The other operator's well its rig is on, or null when it stands idle, for hire. */
  wellId: string | null;
  /**
   * Step 3: when it shipped its rig out of the county, and why: for want of work ("slack", money in
   * hand: it may come back when rigs are wanted) or with nothing left ("broke": its outfit sold).
   * Absent or null while it is here. Public: a rig loaded at the depot, or sold, is seen.
   */
  left?: { at: GameTime; why: "slack" | "broke" } | null;
  /** Step 4: its driller, as Beaumont knows him (his name, his years, the talk). Absent before step 4's migration. */
  driller?: Driller;
}

/** An operator that has taken a lease and is waiting for a rig to drill it. Public: the lease and the want are talked of. */
export interface WaitingVenture {
  id: string;
  operator: string;
  surveyId: string;
  x: number;
  y: number;
  /** When it began to wait. */
  since: GameTime;
  /** Step 4: the company's own place in the queue, and the money it will set aside for the hole. */
  company?: { depositCents: number };
}

export interface RushState {
  wells: RivalWell[];
  leases: RivalLease[];
  /** Contractors' rigs in the county (step 2). Absent until the first venture after a strike. */
  contractors?: Contractor[];
  /** Ventures waiting for a rig, oldest first (step 2). Absent until the first venture after a strike. */
  waiting?: WaitingVenture[];
  /**
   * Step 4: what Beaumont has seen contractors' drillers do, by driller id: the company's holes in
   * full, other operators' holes as far as their outcome is known (wells, oil, dry). Public.
   */
  drillerRecords?: Record<string, DrillerRecord>;
  /** Names of the operators that have come, in order of arrival. */
  operators: string[];
  /** Barrels the other operators sent to the railhead this month and last (public: Beaumont's shipments). */
  monthOthersBbl: number;
  lastMonthOthersBbl: number;
  next: number;
}

export const emptyRush = (): RushState => ({ wells: [], leases: [], operators: [], monthOthersBbl: 0, lastMonthOthersBbl: 0, next: 1 });

/** A public strike or dry hole, as Beaumont hears of it: the company's or another operator's. */
export interface PublicWell {
  x: number;
  y: number;
  t: GameTime;
  result: "oil" | "gas" | "dry";
  depthFt: number;
}

/** Who holds a survey's lease now, if anyone other than the company. */
export function rivalHolder(rush: RushState, surveyId: string, now: GameTime): RivalLease | undefined {
  return rush.leases.find((l) => l.surveyId === surveyId && l.until > now);
}
