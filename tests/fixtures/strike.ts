import { MINUTES_PER_DAY, type Command, type WorldState } from "../../src/sim";
import type { Engine } from "../../src/sim/core/engine";
import type { OperationsState } from "../../src/sim/operations";
import { CONTRACT, depositLimits, termsForFt } from "../../src/sim/commercial/contracts";
import { post } from "../../src/sim/company/ledger";

/**
 * Step 5.2: the field golden's strike (seed 0000000000b10005, A-121-7-5, oil at 1,335 ft) at the
 * calibrated drilling pace takes about 55 days instead of about 20. The company of the script, with
 * every dollar the bank will lend ($300), comes in with $41 and cannot pay the $80 to cap its own
 * gusher, so the campaign ends there (measured and reported in docs/investigations/step5.2-validation.md;
 * no economic rule was changed for it). The tests built on this strike are about what comes after it
 * (the field, offsets, the Rush, contracting, hiring), so they give the company $200 more opening
 * capital. A TEST FIXTURE, not a game rule.
 */
export const STRIKE_FIXTURE_CAPITAL_CENTS = 20_000;

export function strikeWorld(engine: Pick<Engine, "createWorld">, seed = "0000000000b10005"): WorldState {
  const w = engine.createWorld(seed as never, 0);
  const ledger = (w.systems.operations as unknown as { ledger: Parameters<typeof post>[0] }).ledger;
  post(ledger, w.time, "opening", "Test fixture (step 5.2): capital to see the strike through", [
    { account: "cash", cents: STRIKE_FIXTURE_CAPITAL_CENTS },
    { account: "equity", cents: -STRIKE_FIXTURE_CAPITAL_CENTS },
  ]);
  return w;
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
