/**
 * What the company can still do: the single source of truth for "is there a way forward?"
 *
 * The campaign ends when this returns no path, and every piece of advice the game gives is
 * drawn from it, so the game never recommends something the company cannot do. Bankruptcy is
 * a real outcome: a company that borrows to the limit and spends it can run out of paths.
 * Pure and public: it reads the company's position only. Imports no truth.
 */
import { BORROW_STEP_CENTS, USED_RIG_PRICE } from "./bank";
import { CAP_COST } from "./production";
import { MIN_DEPOSIT_CENTS } from "../commercial/contracts";

/** A month's contract drilling for another operator, with the company's own rig. */
export const CONTRACT_DAYS = 30;
/** Paid up front: the crew's wages and fuel for the month. */
export const CONTRACT_WAGES = 150;
/** Paid by the operator when the job is done. */
export const CONTRACT_PAY = 400;
/** The least a fresh attempt needs: a derrick and fifteen days of rig time. */
export const MIN_ATTEMPT_DAYS = 15;
/**
 * Find the Fun balance (approved 1 Dec 2026): a real attempt, a derrick and seventy days of rig time ($1,190 at
 * the usual $12 a day, about 1,700 ft at the usual pace). Contract work is open to the company until it holds
 * that much, so a careful company can earn its way to a second hole worth drilling instead of a token one.
 * [G] a recalibration of the existing threshold (it was the fifteen-day minimum, $530), measured in
 * docs/investigations/find-the-fun-balance.md; [D] oil drillers took contract work between ventures
 * (docs/research/contracting-1876-1903.md). The pay and the month stay as they were.
 */
export const REAL_ATTEMPT_DAYS = 70;

export type RecoveryPath =
  | { kind: "producing" }
  | { kind: "drilling" }
  | { kind: "contracted"; until: number }
  | { kind: "cap"; borrowCents: number }
  | { kind: "drill"; surveyId: string; borrowCents: number }
  | { kind: "leaseAndDrill"; surveyId: string; leaseCents: number; borrowCents: number }
  | { kind: "contract"; borrowCents: number }
  | { kind: "buyRig"; borrowCents: number }
  | { kind: "pull"; wellId: string; costCents: number; valueCents: number; borrowCents: number }
  /** Step 4: the company has its place in line for a contractor's rig. */
  | { kind: "awaitingRig" }
  /** Step 4: hire a contractor's rig (one has come to the county) for a well on land held, or leased first. */
  | { kind: "hire"; surveyId: string; leaseCents: number; borrowCents: number };

/** The company's position, in cents. Everything here is the company's own, public information. */
export interface Position {
  cashCents: number;
  /** What the bank would lend now, beyond the current debt. */
  creditRoomCents: number;
  /** What the bank would lend beyond the debt if the company owned a rig (for buying one). */
  creditRoomWithRigCents: number;
  rigOwned: boolean;
  producers: number;
  wellActive: boolean;
  uncappedOil: boolean;
  contractUntil: number | null;
  heldLeases: string[];
  /** The cheapest lease on offer, if one is needed. */
  cheapestLease: (() => { surveyId: string; cents: number } | null) | null;
  derrickCents: number;
  dayCents: number;
  /** Step 4: a drilling contractor has come to the county (so a rig can be hired, or waited for). */
  contractorsInCounty?: boolean;
  /** Step 4: the company is waiting in line for a rig. */
  waitingForRig?: boolean;
  /** Casing that could be pulled from the dead hole, as far as the company can judge it. */
  pull: { wellId: string; costCents: number; valueCents: number } | null;
}

/** Whole borrowing steps needed to have `needCents` in hand. */
const borrowFor = (needCents: number, cashCents: number) => Math.max(0, Math.ceil((needCents - cashCents) / BORROW_STEP_CENTS) * BORROW_STEP_CENTS);

/** The cost of a fresh attempt on land already held: a derrick and fifteen days. */
export const attemptCents = (p: Pick<Position, "derrickCents" | "dayCents">) => p.derrickCents + MIN_ATTEMPT_DAYS * p.dayCents;

/** Contract work is for lean times: the company takes it while it cannot afford a real attempt of its own. */
export const contractOffered = (p: Pick<Position, "cashCents" | "derrickCents" | "dayCents">) => p.cashCents < p.derrickCents + REAL_ATTEMPT_DAYS * p.dayCents;

export function recoveryPaths(p: Position): RecoveryPath[] {
  const out: RecoveryPath[] = [];
  if (p.producers > 0) out.push({ kind: "producing" });
  if (p.wellActive) out.push({ kind: "drilling" });
  if (p.contractUntil !== null) out.push({ kind: "contracted", until: p.contractUntil });
  const canHave = (need: number, room = p.creditRoomCents) => { const b = borrowFor(need, p.cashCents); return b <= room ? b : -1; };
  if (p.uncappedOil) {
    const b = canHave(CAP_COST * 100);
    if (b >= 0) out.push({ kind: "cap", borrowCents: b });
  }
  if (p.rigOwned && !p.wellActive && p.contractUntil === null) {
    const attempt = attemptCents(p);
    const held = p.heldLeases[0];
    if (held !== undefined) {
      const b = canHave(attempt);
      if (b >= 0) out.push({ kind: "drill", surveyId: held, borrowCents: b });
    } else {
      const lease = p.cheapestLease?.();
      if (lease) {
        const b = canHave(attempt + lease.cents);
        if (b >= 0) out.push({ kind: "leaseAndDrill", surveyId: lease.surveyId, leaseCents: lease.cents, borrowCents: b });
      }
    }
    if (contractOffered(p)) {
      const b = canHave(CONTRACT_WAGES * 100);
      if (b >= 0) out.push({ kind: "contract", borrowCents: b });
    }
  }
  // Pulling casing from a dead hole is worth doing only if the pipe fetches more than the rig days.
  if (p.pull && p.rigOwned && !p.wellActive && p.contractUntil === null && p.pull.valueCents > p.pull.costCents) {
    const b = canHave(p.pull.costCents);
    if (b >= 0) out.push({ kind: "pull", ...p.pull, borrowCents: b });
  }
  if (!p.rigOwned) {
    // Buy a used rig, then take contract work (or drill) with it.
    const b = canHave(USED_RIG_PRICE * 100);
    const after = p.cashCents + b - USED_RIG_PRICE * 100;
    const roomAfter = p.creditRoomWithRigCents - b;
    if (b >= 0 && after + roomAfter >= CONTRACT_WAGES * 100) out.push({ kind: "buyRig", borrowCents: b });
  }
  // Step 4: a contractor's rig, when one has come to the county (never before a strike: none has).
  if (p.waitingForRig) out.push({ kind: "awaitingRig" });
  else if (p.contractorsInCounty && !p.wellActive) {
    const need = p.derrickCents + MIN_DEPOSIT_CENTS;
    const held = p.heldLeases[0];
    if (held !== undefined) {
      const b = canHave(need);
      if (b >= 0) out.push({ kind: "hire", surveyId: held, leaseCents: 0, borrowCents: b });
    } else {
      const lease = p.cheapestLease?.();
      if (lease) {
        const b = canHave(need + lease.cents);
        if (b >= 0) out.push({ kind: "hire", surveyId: lease.surveyId, leaseCents: lease.cents, borrowCents: b });
      }
    }
  }
  return out;
}
