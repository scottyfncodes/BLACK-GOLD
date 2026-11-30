import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, operationsOf, printedMap, startOfNextMonth, type SimEvent, type WorldState } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { CARRY_ON_MAX_DAYS, GameRuntime } from "../../src/app/runtime";

/**
 * Step 5.2 P1: "Carry on" runs until something needs the player. With work in hand it is not stopped by
 * the month's end, nor by a breakdown, a repair or a Sunday; with nothing going it stops at the start of
 * next month, as Skip did.
 */
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });

function runtimeOn(w: WorldState): GameRuntime {
  const rt = new GameRuntime(w.seed);
  (rt as unknown as { world: WorldState }).world = w;
  (rt as unknown as { changed(): void }).changed();
  return rt;
}

/** Press Carry on once; run until the runtime pauses itself. Returns the interrupting events seen, and the game days it ran. */
function press(rt: GameRuntime): { stops: SimEvent[]; days: number } {
  const stops: SimEvent[] = [];
  const world = (rt as unknown as { world: WorldState }).world;
  const t0 = world.time;
  const handle = (rt as unknown as { handleEvents(e: SimEvent[]): void }).handleEvents.bind(rt);
  (rt as unknown as { handleEvents(e: SimEvent[]): void }).handleEvents = (events) => { for (const e of events) if (e.interrupt) stops.push(e); handle(events); };
  rt.setSpeed("skip");
  for (let i = 0; i < 10_000 && rt.snapshot().speed === "skip"; i++) rt.tick(250);
  (rt as unknown as { handleEvents(e: SimEvent[]): void }).handleEvents = handle;
  return { stops, days: (world.time - t0) / 1440 };
}

describe("Carry on (step 5.2 P1)", () => {
  it("with nothing going, stops at the start of next month, as Skip did", () => {
    const w = gameEngine.createWorld("00000000000a1eef" as never, CAMPAIGN_START);
    const rt = runtimeOn(w);
    press(rt);
    expect(w.time).toBe(startOfNextMonth(CAMPAIGN_START));
  });

  it("with a hole going, runs until something needs the player: never stopped by a breakdown, a repair or a Sunday", () => {
    let holes = 0, presses = 0, longest = 0;
    const kinds = new Set<string>();
    for (let i = 0; i < 30 && holes < 6; i++) {
      const seed = (0xa0000 + i * 7919).toString(16).padStart(16, "0");
      const hill = printedMap(seed as never).hills[0];
      if (!hill) continue;
      const at = { x: hill.x + 0.3, y: hill.y + 0.2 };
      const sv = SURVEYS.find((s) => insidePoly(s.poly, at.x, at.y));
      if (!sv) continue;
      const w = gameEngine.createWorld(seed as never, CAMPAIGN_START);
      cmd(w, "lease.take", { surveyId: sv.id, offer: "asking" });
      cmd(w, "rig.spud", at);
      cmd(w, "rig.auto", { on: true });
      const rt = runtimeOn(w);
      for (let k = 0; k < 60; k++) {
        const s = operationsOf(w).well!.status;
        if (s === "dry" || s === "gusher" || operationsOf(w).outcome.ended) break;
        const r = press(rt);
        presses++;
        longest = Math.max(longest, r.days);
        // Each press ends at a stop that carries a choice, or at the cap.
        expect(r.stops.length > 0 || r.days >= CARRY_ON_MAX_DAYS - 0.01, `press ran ${r.days} days and stopped for nothing`).toBe(true);
        for (const e of r.stops) {
          const kind = (e.data as { kind?: string } | undefined)?.kind ?? e.type;
          kinds.add(kind);
          expect(["breakdown", "repaired"]).not.toContain(kind);
          expect(String((e.data as { message?: string } | undefined)?.message ?? "")).not.toMatch(/^Sunday/);
        }
        // Answer the driller as an owner would (pipe and fishing yes; counsel to quit, no).
        const p = operationsOf(w).crew.pending;
        if (p) rt.command(p.kind === "quit" || p.kind === "decide" ? "crew.decline" : "crew.accept", { id: p.id });
        if (operationsOf(w).well!.status === "stuck" && !operationsOf(w).crew.pending && !operationsOf(w).well!.busy) rt.command("rig.fish", null);
      }
      holes++;
    }
    expect(holes).toBe(6);
    // A month's end no longer stops it: some press ran past one.
    expect(longest).toBeGreaterThan(31);
    // Every press ended at a decision (checked above, press by press). With the driller on the rig, news is
    // not a stop: the derrick up, tools freed by the jars, tools stuck (his counsel is the stop).
    for (const k of ["breakdown", "repaired", "fished", "rigged", "stuck"]) expect([...kinds], k).not.toContain(k);
    expect(presses).toBeGreaterThan(holes);
  }, 120_000);
});
