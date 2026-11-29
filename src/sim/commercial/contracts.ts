/**
 * PRIVATE COMMERCIAL KNOWLEDGE: the money between other operators' ventures and the contractors
 * who drill for them (contract-market step 3). Pure arithmetic over figures in economy1890.ts, each
 * with its standing there (the footage rate is documented for Pennsylvania and only estimated for
 * Texas; the rest are derived or estimated). Imports no truth: what a hole will cost is reckoned
 * from the county's public pace (HOLE); what it did cost is settled when it is done.
 */
import { fig } from "../../content/economy1890";
import { HOLE } from "../rush/decide";
import { COSTS } from "../operations";

const cents = (dollars: number) => Math.round(dollars * 100);

export const CONTRACT = {
  /** By the foot (documented for Pennsylvania 1886–88; an estimate for Texas). */
  footageCents: cents(fig("rig.footage").value),
  /** By the day (derived). */
  dayRateCents: cents(fig("rig.dayRate").value),
  /** A contractor's cost of a working day, and of an idle one (estimated). */
  workDayCents: cents(fig("rig.workDayCost").value),
  idleDayCents: cents(fig("rig.idleDayCost").value),
  /** A contractor's money when it first comes into the county, and the rail either way (estimated). */
  arrivalCashCents: cents(fig("rig.arrivalCash").value),
  railCents: cents(fig("rig.railCost").value),
  /** The derrick and rig timbers: the venture's, under either form (as the company's own derrick costs). */
  derrickCents: cents(COSTS.rigUp),
  /**
   * What a venture commits: a derrick and between 1,400 and 2,200 feet by the foot. These were the
   * depths other operators' purses reached before step 3 (calibrated); the same purse is now money.
   */
  minDepthFt: 1_400,
  extraDepthFt: 800,
} as const;

export type ContractForm = "footage" | "day";

/** A venture's money, from the same purse draw that set how deep it could go before step 3. */
export const ventureCapitalCents = (purse: number) => CONTRACT.derrickCents + Math.round((CONTRACT.minDepthFt + CONTRACT.extraDepthFt * purse) * CONTRACT.footageCents);

/** Days a hole to `ft` takes, by the county's reckoning. */
export const reckonedDays = (ft: number) => HOLE.rigUpDays + ft / HOLE.ftPerDay;

/**
 * How deep a venture's money will take a hole under each form, the derrick paid first: whole feet by
 * the foot; by the day, the feet that whole days (rigging up included) will make. In whole units so
 * that what a hole is billed never runs a cent past what the venture set aside for it.
 */
export function affordableFt(capitalCents: number, form: ContractForm): number {
  const left = Math.max(0, capitalCents - CONTRACT.derrickCents);
  if (form === "footage") return Math.floor(left / CONTRACT.footageCents);
  const days = Math.floor(left / CONTRACT.dayRateCents);
  return Math.max(0, (days - HOLE.rigUpDays) * HOLE.ftPerDay);
}

/**
 * The terms a contractor will drill on. By the foot it carries the hole's risk (a lost hole earns it
 * nothing), so it takes footage work only when it could stand to lose what this hole will cost it
 * to drill; short of that, only by the day, when the venture carries the risk. No negotiation: the
 * contractor's money decides.
 */
export function termsFor(contractorCashCents: number, capitalCents: number): ContractForm {
  const exposure = Math.ceil(reckonedDays(affordableFt(capitalCents, "footage")) * CONTRACT.workDayCents);
  return contractorCashCents >= exposure ? "footage" : "day";
}

/** What the venture owes the contractor when the hole is done, and what drilling it cost the contractor. */
export function settlement(form: ContractForm, ft: number, days: number, lost: boolean): { owedCents: number; costCents: number } {
  const costCents = days * CONTRACT.workDayCents;
  if (form === "day") return { owedCents: days * CONTRACT.dayRateCents, costCents };
  return { owedCents: lost ? 0 : Math.round(ft * CONTRACT.footageCents), costCents };
}

/**
 * Whether an idle contractor ships its rig out. It cannot wait once its money is down to the rail
 * fare out; otherwise it waits while the county's draw gives it work worth the waiting: its turn
 * among the idle rigs (hired in the order they came), at the rate ventures form now (public
 * excitement). Waiting costs its keep until then; leaving costs the fare out and the job it would
 * have had. It leaves when the first is the dearer.
 */
export function leaves(cashCents: number, turn: number, venturesPerDay: number, expectedJobCents: number): "broke" | "slack" | null {
  if (cashCents <= CONTRACT.railCents) return "broke";
  if (venturesPerDay <= 0) return "slack";
  const waitDays = turn / venturesPerDay;
  return waitDays * CONTRACT.idleDayCents > expectedJobCents + CONTRACT.railCents ? "slack" : null;
}

/** Before a contractor has drilled anything: what a day-work hole of middling depth would clear. */
export const priorJobCents = Math.round(reckonedDays(CONTRACT.minDepthFt + CONTRACT.extraDepthFt / 2) * (CONTRACT.dayRateCents - CONTRACT.workDayCents));
