/**
 * The company's operations as the player sees them: money and the well being drilled.
 * Everything here is observable on the rig floor (depth, cuttings, how the line feels, how
 * fast the bit is cutting). Nothing here is geological truth; rock type is known only from
 * bailed samples (knowledge). Imports no truth.
 */
import type { HaulState } from "./company/haul";
import type { WorldState } from "./core/engine";
import type { GameTime } from "./core/time";
import type { AccountEvidence, ReadingEvidence, SampleEvidence, WellRecordEvidence } from "./knowledge/types";
import { cashCents, debtCents, type Ledger } from "./company/ledger";
import type { LeaseBook } from "./company/leases";
import type { ProductionBook } from "./company/production";
import { RIG_BOOK, type BankState } from "./company/bank";
import { oilPriceCents } from "./company/production";
import type { CasingString, DriveJob } from "./company/casing";
import { dayRateCents, type Crew } from "./company/crew";
import type { FieldState } from "./hidden/reservoir";
import type { RushState } from "./rush/types";
import type { CommercialState } from "./commercial";
import { CONTRACT, DEPOSIT_PRESETS_CENTS, depositLimits, MIN_DEPOSIT_CENTS, termsForFt } from "./commercial/contracts";

export type WellStatus = "rigging" | "drilling" | "stuck" | "gusher" | "dry";
export type Operation = "rigup" | "bail" | "dress" | "case" | "fish" | "drive" | "swage" | "repair";

export interface Well {
  id: string;
  name: string;
  x: number;
  y: number;
  surveyId: string;
  spudAt: GameTime;
  status: WellStatus;
  /** Depth of the hole (ft). */
  depthFt: number;
  /** How far the temper screw has let the tools down (ft). Ideal: just past bottom. */
  reachFt: number;
  /** Cuttings in the hole above the bit (ft). Cushions every blow. */
  fillFt: number;
  /** 1 = freshly dressed bit, 0 = blunt. */
  sharp: number;
  /** Casing set to this depth (ft): the deepest shoe. */
  casedFt: number;
  /** The strings in the hole, largest first (at most three). */
  strings: CasingString[];
  /** Sand working in beneath a shoe seated in sand (ft of open sand it is equivalent to). */
  leakFt: number;
  /** Where the hole made water as it was drilled (top, base in ft): what the crew saw, nothing deeper. */
  waterFt: [number, number][];
  /** Fishing jobs run on this hole. */
  fishCount: number;
  /**
   * The driller's counsel on this hole that was not taken, by kind: declined, or left unanswered
   * until he took the silence for "drill on". Absent until some is (saves before it have none).
   */
  unheeded?: Partial<Record<string, number>>;
  /** The company's driller in charge of this well (his record answers for it). */
  driller: string;
  /**
   * Step 4: the well is drilled with a contractor's rig, crew and driller, not the company's. The
   * terms and the money set aside are the company's own business (it is a party), so they are here.
   */
  hired?: HiredRig | null;
  /**
   * Step 5: the hole is a venture's, drilled by the company's rig and crew under contract. It is
   * not one of the company's wells: its outcome is the venture's, and is public as theirs.
   */
  client?: { rivalId: string; form: "footage" | "day" } | null;
  /** The rig is pulling this hole's casing until then. */
  pullingUntil?: number | null;
  /** Step 5.2 P1: the depth the company has said to stop at (the crew holds there), and whether that was reported. */
  stopAtFt?: number | null;
  stopReported?: boolean;
  /** Step 5.2 P1: the driller has said the money runs short of the target (said once, until it no longer does). */
  shortWarned?: boolean;
  /** Drive pipe going down, if any. */
  drive?: DriveJob | null;
  /** A string has collapsed in the hole: about where, and how many swaging jobs have been tried. */
  collapse?: { atFt: number; attempts: number } | null;
  /** Sand the bailer brought up beyond the cuttings, per hour since the bail before (ft/hour): what the crew sees of sand running in. */
  lastInflow?: number;
  /**
   * A run of bails from about the same bottom: where it began (ft), when, and how many bails since.
   * The crew sees it on the bailer line: it goes down to the same mark and comes back with sand
   * that has run in. A new run starts when the hole is 5 ft deeper than where this one began, or
   * when a string is set.
   */
  noHole?: { fromFt: number; at: number; bails: number } | null;
  /** When the hole was last bailed, and the sand come in since (ft). */
  lastBailAt?: number;
  sandInFt?: number;
  /** Feet of uncased sand open to the hole. Sands heave in. */
  openSandFt: number;
  feeding: boolean;
  auto: boolean;
  /** An operation in progress, and when it ends. */
  /** What the crew is doing, until when (step 5.2: a repair names what broke). */
  busy: { op: Operation; until: GameTime; what?: string } | null;
  lastBailFt: number;
  /** Penetration last tick (ft/hour) and how squarely the bit struck (0–1): the driller's "feel". */
  rop: number;
  contact: number;
  /** Why the well ended, in words. */
  outcome?: string;
  /** Rig ticks in a row with nobody working: no hole made by hand, or stuck tools left waiting. */
  idleTicks: number;
  /** The low-money warning has been given for this well. */
  lowFundsWarned: boolean;
}

/** A contractor's rig on the company's well (step 4). */
export interface HiredRig {
  contractor: string;
  form: "footage" | "day";
  /** Money set aside for the hole (held as a deposit, settled when the hole ends). */
  depositCents: number;
  /** How far the deposit takes the hole: feet by the foot, days by the day. */
  limitFt: number | null;
  limitDays: number | null;
  /** The company was told the contract is near its end. */
  warned?: boolean;
  /** By the foot, the contractor's driller gave the hole up as lost (it earns nothing for it). */
  lost?: boolean;
}

/** A month's contract drilling for another operator, with the company's own rig. */
export interface Contract {
  until: number;
}

/** How the campaign has gone: its first producing well, and whether it has ended. */
export interface CampaignOutcome {
  firstOilAt: number | null;
  firstOilWell: string | null;
  endedAt: number | null;
  ended: "bankrupt" | null;
}

export const emptyOutcome = (): CampaignOutcome => ({ firstOilAt: null, firstOilWell: null, endedAt: null, ended: null });

export interface OperationsState {
  /** The company's books: the only record of money (see company/ledger.ts). */
  ledger: Ledger;
  /** Rig time run today and not yet entered in the books (posted at midnight). */
  accrued: { ticks: number };
  /** The company's land: leases taken, lapsed or released. */
  leases: LeaseBook;
  /** Capped oil wells selling their oil. */
  production: ProductionBook;
  /** The bank: interest accrued, warnings, lien, and whether the company owns a rig. */
  bank: BankState;
  /** The rig is out on contract to another operator. */
  contract: Contract | null;
  /** The company's driller, the men it might hire, his standing orders and his advice. */
  crew: Crew;
  /** Tools the company owns besides the rig: the drive head and clamps for driving pipe. */
  tools: { driveHead: boolean };
  outcome: CampaignOutcome;
  well: Well | null;
  /** Earlier wells (finished). */
  past: Well[];
  samples: SampleEvidence[];
  /**
   * What the company knows that bears on its holes, kept where its driller can read it: the
   * geologist's readings and settlers' accounts (told him as they come in), and the accounts of
   * the company's own ended holes.
   */
  notebook: (ReadingEvidence | WellRecordEvidence | AccountEvidence)[];
  /** HIDDEN: the oil in the ground as it is drawn (sim/hidden/reservoir.ts). Never in the view. */
  field: FieldState;
  /** The Rush: other operators' wells and leases, as Beaumont knows them (public). */
  rush: RushState;
  /** M10a: the field's hauling, made when the field first has a well (absent before: no field, no hauling). */
  haul?: HaulState;
  /** PRIVATE: counterparties' own plans (sim/commercial). Never in the view. Absent until the first one. */
  commercial?: CommercialState;
  /** Step 5: the company's rig put out for hire (absent until it first is). */
  forHire?: ForHire | null;
  /** Step 5: a venture's offer of work, waiting on the company's answer. */
  offer?: ClientOffer | null;
  /** Step 5: the company's rig on a venture's hole (kept, once done, until the next job). */
  client?: ClientJob | null;
  /** Step 5: the company's contract drilling, in sum (absent until the first job). */
  contracting?: ContractingBook;
  next: number;
}

/** Step 5: the standing order that puts the company's rig out for hire. */
export interface ForHire {
  /** The terms the company works on. */
  form: "footage" | "day";
  since: number;
  /**
   * Contractors in the county when the order was given: the company's rig takes its place among
   * the idle rigs after these, as a newcomer's rig would (no priority).
   */
  after: number;
}

/** Step 5: the person who speaks for a venture (public: who is asking). */
export interface Principal {
  name: string;
  /** What he is, in Beaumont's words. */
  calling: string;
}

/**
 * Step 5: a venture's offer of work to the company's rig. Public to the company: who asks, where,
 * on what terms, and how deep the venture's money takes the hole (never how much money it has).
 */
export interface ClientOffer {
  id: string;
  ventureId: string;
  operator: string;
  principal: Principal;
  surveyId: string;
  x: number;
  y: number;
  form: "footage" | "day";
  limitFt: number | null;
  limitDays: number | null;
  madeAt: number;
  /** The answer is wanted by then (one day): past it, the venture looks elsewhere. */
  until: number;
  /** When the venture began looking for a rig (it keeps its place in line if turned down). */
  since: number;
}

/** Step 5: the company's rig on a venture's hole, and, once done, how it ended. */
export interface ClientJob {
  rivalId: string;
  ventureId: string;
  operator: string;
  principal: Principal;
  form: "footage" | "day";
  limitFt: number | null;
  limitDays: number | null;
  hole: Well;
  /** The company took its rig off the hole before it was done. */
  withdrawn?: boolean;
  /** The settlement, once done (cents). */
  settled?: { owedCents: number; paidCents: number; shortCents: number; lost: boolean } | null;
}

/** Step 5: the company's contract drilling in sum (cents). */
export interface ContractingBook {
  jobs: number;
  paidCents: number;
  shortCents: number;
  /** Holes lost by the foot (given up, or the rig taken off), which earn nothing. */
  lost: number;
  offers: number;
  declined: number;
}

/**
 * The company's purse at the start ($). Step 5.2 P0 (approved 30 Nov 2026): $2,500, recalibrated to the
 * calibrated drilling pace. $1,500 had been set in M2 against a pace about 2.5× the evidence, and at the
 * calibrated pace bought one attempt; $2,500 restores the first hour's measured shape
 * (docs/investigations/step5.2-depth-proposal.md §1.1). The original slice planned about $4,000.
 */
export const STARTING_CASH = 2500;
/** The rig and tools the company starts with, carried in the books at this value (see company/bank.ts). */
export const RIG_VALUE = RIG_BOOK;
export { COSTS } from "./costs";

export interface OperationsView {
  /** Cash in hand (dollars), from the books, less rig time not yet entered. */
  cash: number;
  /** Owed to the bank (dollars). */
  debt: number;
  ledger: Ledger;
  leases: LeaseBook;
  production: ProductionBook;
  bank: BankState;
  contract: Contract | null;
  outcome: CampaignOutcome;
  crew: Crew;
  tools: { driveHead: boolean };
  /** What a day of rig time costs now: the crew and the driller's wage (dollars). */
  dayRate: number;
  /** This year's price of a barrel of crude at the railhead (cents). */
  oilPriceCents: number;
  well: Well | null;
  past: Well[];
  /** Other operators in the field: their wells and leases as Beaumont knows them. */
  rush: RushState;
  /** The field's hauling (public): teams, the rate's rise, a standing contract, the company's settings. Null before any well. */
  haul: HaulState | null;
  /** Step 4: hiring a contractor's rig, as the company would be offered it. Null until a contractor has come to the county. */
  hire: HireView | null;
  /** Step 5: the company's rig for hire, an offer waiting, the job it is on, and its contract drilling in sum. */
  contracting: ContractingView;
}

export interface ContractingView {
  forHire: ForHire | null;
  offer: ClientOffer | null;
  client: ClientJob | null;
  book: ContractingBook | null;
}

/**
 * Step 4: what the company would be offered. Each idle contractor's terms at the deposits the notes
 * suggest (the form is what the contractor offers; its money, which decides it, stays its own), and
 * the company's place in line.
 */
export interface HireView {
  offers: { contractorId: string; byDeposit: { depositCents: number; form: "footage" | "day"; limitFt: number | null; limitDays: number | null }[] }[];
  waiting: { place: number; surveyId: string; depositCents: number } | null;
  minDepositCents: number;
}

function hireView(o: OperationsState): HireView | null {
  const cs = o.rush?.contractors ?? [];
  if (!cs.length) return null;
  const books = o.commercial?.books ?? {};
  const offers = cs.filter((c) => !c.left && c.wellId === null).map((c) => ({
    contractorId: c.id,
    byDeposit: DEPOSIT_PRESETS_CENTS.map((d) => {
      const form = termsForFt(books[c.id]?.cashCents ?? CONTRACT.arrivalCashCents, depositLimits(d, "footage").limitFt!, books[c.id]);
      return { depositCents: d, form, ...depositLimits(d, form) };
    }),
  }));
  const q = o.rush.waiting ?? [];
  const k = q.findIndex((v) => !!v.company);
  return { offers, waiting: k < 0 ? null : { place: k + 1, surveyId: q[k]!.surveyId, depositCents: q[k]!.company!.depositCents }, minDepositCents: MIN_DEPOSIT_CENTS };
}

/** Rig time accrued today, in cents (whole cents, rounded once). */
export function accruedCents(o: OperationsState): number {
  return Math.round((dayRateCents(o.crew) * o.accrued.ticks) / 288);
}

export function operationsOf(world: Readonly<WorldState>): OperationsView {
  const o = world.systems.operations as unknown as OperationsState;
  return { cash: (cashCents(o.ledger) - accruedCents(o)) / 100, debt: debtCents(o.ledger) / 100, ledger: o.ledger, leases: o.leases, production: o.production, bank: o.bank, contract: o.contract, outcome: o.outcome, crew: o.crew, tools: o.tools, dayRate: dayRateCents(o.crew) / 100, oilPriceCents: oilPriceCents(world.time), well: o.well, past: o.past, rush: o.rush, haul: o.haul ?? null, hire: hireView(o), contracting: { forHire: o.forHire ?? null, offer: o.offer ?? null, client: o.client ?? null, book: o.contracting ?? null } };
}

/** Samples are evidence like any other; they join the knowledge view. */
export function samplesOf(world: Readonly<WorldState>): SampleEvidence[] {
  return (world.systems.operations as unknown as OperationsState).samples;
}
