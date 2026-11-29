/**
 * PRIVATE COMMERCIAL KNOWLEDGE (docs/DESIGN.md §3.1; docs/investigations/contract-market-plan.md §1).
 *
 * The simulation keeps three classes of information apart:
 *  - Sealed geological truth (`sim/geology/truth`, `sim/hidden`): the ground, and whatever follows
 *    from it before anyone could observe it. Only the engine's physics reads it.
 *  - Private commercial knowledge (this module): what a counterparty holds and has not disclosed,
 *    namely its money and terms, and the notes its crews made of the holes they drilled. It is not truth
 *    (an observation can be wrong, and money is economics) and it is not public: the player may
 *    only infer it. Counterparties decide on their own; UI, rendering, the app and the company's
 *    own readings of the ground never import it (lint-enforced).
 *  - Public information (`sim/rush/types`, news, the printed map): what Beaumont could see or hear.
 *
 * The company's own private knowledge is its books and its notebook, which the player sees.
 *
 * Step 1 of the contract market defined the class and its seal; step 2 keeps here the contractors'
 * own plans (a rig on its way to the county). Later steps add their money and notes. Imports no truth.
 */
import type { AccountEvidence, SampleEvidence } from "../knowledge/types";
import type { ContractForm } from "./contracts";

/** In what capacity a party saw a hole: as the operator whose hole it was, or as the contractor drilling it. */
export type Capacity = "operator" | "contractor";

/**
 * What a party's crew observed of a hole it drilled, kept privately by that party. It reuses the
 * company's own observational evidence (provenance "observed"): the same fields any crew on the
 * floor could see, and nothing sealed.
 */
export interface PrivateNote {
  /** Who holds the note: an operator or contractor in the county. */
  holder: string;
  capacity: Capacity;
  /** Whose hole it was. */
  for: string;
  evidence: AccountEvidence | SampleEvidence | HoleOutcome;
}

/** What a contractor's crew knows of another operator's hole it drilled: how it ended, and how deep (step 4). */
export interface HoleOutcome {
  kind: "outcome";
  wellId: string;
  result: "oil" | "gas" | "dry";
  depthFt: number;
  t: number;
}

/** A contractor's own books (step 3): private. What Beaumont sees of it is its rig, at work or idle, here or gone. */
export interface ContractorBooks {
  cashCents: number;
  /** Paid by ventures, and spent on drilling, idling and rail: since it first came to the county. */
  earnedCents: number;
  spentCents: number;
  /** Holes it has finished, and those it lost by the foot (earning nothing for them). */
  jobs: number;
  lostByFoot: number;
  /** What ventures owed it and could not pay. */
  unpaidCents: number;
  /** What its finished holes cleared, all told (paid less their drilling): its own measure of a job's worth. */
  marginCents: number;
  /**
   * Step 4: feet made and days drilling (rigging up aside) on the holes it worked foot by foot (the
   * company's): its own measure of how fast hole is made, which it reckons by once it has any.
   */
  fullFeet?: number;
  fullDrillDays?: number;
}

/** The terms of a rival well's drilling and the venture's money behind it (step 3): private to the two parties. */
export interface RigContract {
  contractor: string;
  form: ContractForm;
  /** The venture's money for the hole, after its derrick. Null for a hole spudded before step 3 (paid in full). */
  capitalCents: number | null;
  startedAt: number;
  /** Step 5: what the venture has paid out of that money on the hole so far, for pipe and (by the day) fishing (cents). */
  spentCents?: number;
}

/**
 * The county's contractors' private affairs. Not in the view: Beaumont learns of a rig when it comes
 * in by rail, not when a contractor somewhere decides to send it, and it never sees their books.
 */
export interface CommercialState {
  /** Rigs a contractor has started for the county by rail, not yet arrived. */
  rigsEnRoute: number;
  /** Step 3: each contractor's books, by contractor id. */
  books?: Record<string, ContractorBooks>;
  /** Step 3: the contract on each rival well being drilled, by well id. */
  contracts?: Record<string, RigContract>;  /** Step 4: each contractor's private notes of the holes it drilled, by contractor id. */
  notes?: Record<string, PrivateNote[]>;
  /** Step 5: a venture's money, drawn when it first offers the company's rig its hole, kept if it is turned down (by venture id). */
  ventureCapital?: Record<string, number>;
  /** Step 5: ventures the company has turned down (they are not offered to it again). */
  declined?: string[];
}
