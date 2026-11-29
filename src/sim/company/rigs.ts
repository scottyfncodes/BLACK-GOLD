/**
 * The company's rigs and what each is doing: the one place the engine asks (step 5 decision D7,
 * docs/investigations/step5-plan.md §7.1, §10).
 *
 * The company owns at most one rig today, and drills at most one hole of its own at a time. The
 * engine asks these questions of the rig and of the company's hole through this module, never
 * by reading the stored fields directly, so that a later milestone (M11) can give the company
 * more rigs and more holes by changing what is stored behind these functions, not every caller.
 *
 * Nothing new is stored. The model is read from the fields that already hold the answer:
 * `bank.rigOwned`, `contract` (the fixed contract lifeline), `well` (the company's hole: on its
 * own rig, or since step 4 on a hired one), `well.pullingUntil` and, since step 5, `client` (a
 * venture's hole the company's rig drills under contract). Saves, goldens and play are
 * unchanged.
 *
 * Two things are kept apart, as they are in the world:
 * - **The rig's job.** What the company's own rig and crew are doing.
 * - **The company's hole in progress.** A well being drilled for the company, on its own rig or
 *   on a contractor's (step 4). A hired hole is not a job of the company's rig.
 */
import type { OperationsState, Well } from "../operations";

/** What the company's own rig is doing. */
export type Job =
  | { kind: "idle" }
  /** Drilling a hole of the company's own (rigging up, drilling, or stuck). */
  | { kind: "own"; wellId: string }
  /** Pulling casing from the company's last hole. */
  | { kind: "pulling"; wellId: string; until: number }
  /** Out on the fixed contract (the lifeline, company/recovery.ts). */
  | { kind: "contract"; until: number }
  /** Step 5: drilling a venture's hole under contract. */
  | { kind: "client"; wellId: string };

export interface CompanyRig {
  /** The company's one rig. */
  id: "own";
  job: Job;
}

/** A hole still being made: rigging up, drilling, or stuck (not yet come in or ended). */
export const inProgress = (w: Well | null | undefined): w is Well =>
  !!w && (w.status === "rigging" || w.status === "drilling" || w.status === "stuck");

/** The company's hole in progress, on its own rig or a hired one; null when none is. */
export const activeHole = (st: OperationsState): Well | null => (inProgress(st.well) ? st.well : null);

/** Step 5: the venture's hole the company's rig is drilling, if one is in progress. */
export const clientHole = (st: OperationsState): Well | null => (inProgress(st.client?.hole) ? st.client!.hole : null);

/**
 * The hole the engine works now: a venture's under contract, or the company's own (on its rig or a
 * hired one). At most one is in progress at a time.
 */
export const workedHole = (st: OperationsState): Well | null => clientHole(st) ?? activeHole(st);

/** The company's last hole whose casing is being pulled, if any. */
export const pulling = (st: OperationsState): Well | null => (st.well?.pullingUntil ? st.well : null);

/**
 * The job of the company's rig, read from what is stored. At most one holds at a time (the
 * commands keep them exclusive; tests/sim/rigs.test.ts checks it over a long run).
 */
export function rigJob(st: OperationsState): Job {
  if (st.contract) return { kind: "contract", until: st.contract.until };
  const p = pulling(st);
  if (p) return { kind: "pulling", wellId: p.id, until: p.pullingUntil! };
  const c = clientHole(st);
  if (c) return { kind: "client", wellId: c.id };
  const h = activeHole(st);
  if (h && !h.hired) return { kind: "own", wellId: h.id };
  return { kind: "idle" };
}

/** The company's rigs: none, or its one rig with its job. */
export const companyRigs = (st: OperationsState): CompanyRig[] => (st.bank.rigOwned ? [{ id: "own", job: rigJob(st) }] : []);

/** The company's latest hole, whatever became of it (in progress, come in, or ended); null before the first. */
export const latestHole = (st: OperationsState): Well | null => st.well;

/** Every hole the company has begun, oldest first. */
export const companyHoles = (st: OperationsState): Well[] => (st.well ? [...st.past, st.well] : [...st.past]);

/** How many holes the company has begun (its own and hired): the next is numbered one more. */
export const holesBegun = (st: OperationsState): number => st.past.length + (st.well ? 1 : 0);

/**
 * A new hole becomes the company's hole in progress: the last one, whatever became of it, goes to
 * the past (as it always has, the moment the next is spudded).
 */
export function beginHole(st: OperationsState, w: Well): Well {
  if (st.well) st.past.push(st.well);
  st.well = w;
  return w;
}
