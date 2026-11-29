import type { OperationsView, Well } from "../sim";

const going = (w: Well) => w.status === "rigging" || w.status === "drilling" || w.status === "stuck";

/**
 * The hole the rig view shows: the one being drilled (a venture's under contract, or the company's
 * own), or, when none is, the one that ended last.
 */
export function rigWell(ops: OperationsView): Well | null {
  const c = ops.contracting.client?.hole ?? null;
  const w = ops.well;
  if (!c) return w;
  if (!w) return c;
  if (going(c)) return c;
  if (going(w)) return w;
  return c.spudAt > w.spudAt ? c : w;
}
