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
  evidence: AccountEvidence | SampleEvidence;
}

/**
 * The county's contractors' private plans (step 2). Not in the view: Beaumont learns of a rig when
 * it comes in by rail, not when a contractor somewhere decides to send it.
 */
export interface CommercialState {
  /** Rigs a contractor has started for the county by rail, not yet arrived. */
  rigsEnRoute: number;
}
