import { MINUTES_PER_DAY, type Command, type WorldState } from "../../src/sim";
import type { Engine } from "../../src/sim/core/engine";
import type { OperationsState } from "../../src/sim/operations";
import { CONTRACT, depositLimits, termsForFt } from "../../src/sim/commercial/contracts";

/**
 * The field golden's world (seed 0000000000b10005; A-121-7-5, oil at 1,335 ft). Step 5.2 first gave the
 * company $200 more here, as a test fixture: at the calibrated pace the script's company came in with $41
 * and could not cap its gusher. Step 5.2 P0's opening purse ($2,500) sees the strike through unaided
 * (capped on day 55 with about $1,090 in hand), so the fixture capital is gone: this is the plain world.
 */
export function strikeWorld(engine: Pick<Engine, "createWorld">, seed = "0000000000b10005"): WorldState {
  return engine.createWorld(seed as never, 0);
}

const DAY = MINUTES_PER_DAY;
export const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 };

/** The field golden's script for the strike: the driller trusted, the lease, the spud, $300 borrowed, fishing and capping offered. */
export const STRIKE_SCRIPT: Command[] = ([
  [1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
  ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const),
] as const).map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player" as const, type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);

const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;

/** The strike, drilled and capped (the fixture's capital above), the day its oil is first in the tanks. */
export function strikeCapped(engine: Pick<Engine, "createWorld" | "advance">): WorldState {
  const w = strikeWorld(engine);
  for (let d = 1; d <= 200; d++) {
    engine.advance(w, d * DAY, { commands: STRIKE_SCRIPT.filter((c) => c.t > (d - 1) * DAY && c.t <= d * DAY) });
    if (raw(w).production.producers.length) return w;
  }
  throw new Error("the strike was not capped");
}

/**
 * The strike, run on until a contractor's rig stands idle and the company's own well is done.
 * Step 5.2: in this world's Rush at the calibrated pace no rival well finds oil, so every rig ships out
 * the midnight its hole ends ("too little work"), and none ever stands idle. TEST FIXTURE: the first
 * rig after day 150 that ships out and could drill a $700 hole by the foot is kept in the county until
 * the test is `ready` (each time, its rail fare back in its books). The hiring rules are untouched; that
 * a striking company finds no rig to hire here is reported in docs/investigations/step5.2-validation.md.
 */
export function idleRigWorld(engine: Pick<Engine, "createWorld" | "advance">, ready: (w: WorldState) => boolean = () => true): WorldState {
  const w = strikeWorld(engine);
  let kept: string | null = null;
  for (let d = 1; d <= 900; d++) {
    engine.advance(w, d * DAY, { commands: STRIKE_SCRIPT.filter((c) => c.t > (d - 1) * DAY && c.t <= d * DAY) });
    const o = raw(w);
    const own = o.well?.status !== "drilling" && o.well?.status !== "rigging" && o.well?.status !== "stuck";
    if (d > 150 && own) {
      const books = o.commercial!.books!;
      const gone = (o.rush.contractors ?? []).find((c) => c.left?.why === "slack" && c.left.at > w.time - DAY && c.wellId === null
        && (kept ? c.id === kept : termsForFt(books[c.id]!.cashCents + CONTRACT.railCents, depositLimits(70_000, "footage").limitFt!, books[c.id]!) === "footage"));
      if (gone) {
        kept = gone.id;
        delete (gone as { left?: unknown }).left;
        books[gone.id]!.cashCents += CONTRACT.railCents;
        books[gone.id]!.spentCents -= CONTRACT.railCents;
      }
    }
    if (d > 150 && own && ready(w) && (o.rush.contractors ?? []).some((c) => !c.left && c.wellId === null)) return w;
  }
  throw new Error("no idle rig");
}
