import { it } from "vitest";
import { gameEngine, MINUTES_PER_DAY, operationsOf, type WorldState } from "../../src/sim";
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
it("stuck repro", () => {
  const w = gameEngine.createWorld("ac901e6d25c2742e" as never, 0);
  console.log(JSON.stringify(cmd(w, "lease.take", { surveyId: "A-174-7-2", offer: "asking" }).events.filter((e) => e.type === "command.rejected")));
  cmd(w, "rig.spud", { x: 16.99, y: 7.15 });
  cmd(w, "rig.auto", { on: true });
  const o = () => operationsOf(w) as unknown as { well: { status: string; depthFt: number; auto: boolean; fishCount: number }; crew: { pending: unknown; orders: unknown; notes: { text: string }[] }; cash: number };
  console.log("orders", JSON.stringify(o().crew.orders));
  for (let i = 0; i < 40; i++) {
    const r = gameEngine.advance(w, w.time + 30 * MINUTES_PER_DAY, { stopOnInterrupt: true });
    const ints = r.events.filter((e) => e.interrupt).map((e) => `${e.type}:${JSON.stringify(e.data).slice(0, 160)}`);
    const s = o();
    console.log(Math.floor(w.time / MINUTES_PER_DAY), s.well.status, Math.round(s.well.depthFt), "auto", s.well.auto, "pending", JSON.stringify(s.crew.pending)?.slice(0, 200), "|", ints.join(" || "));
    if (s.well.status === "dry" || s.well.status === "gusher") break;
    if (s.well.status === "stuck" && !s.crew.pending) { console.log("  -> no counsel; player fishes"); cmd(w, "rig.fish"); }
    else if (s.crew.pending) { const p = s.crew.pending as { id: number }; cmd(w, "crew.accept", { id: p.id }); }
  }
});
