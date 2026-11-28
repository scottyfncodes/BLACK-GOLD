import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, gameEngine, knowledgeOf, MINUTES_PER_DAY, operationsOf, type WorldState } from "../../src/sim";
import { balance, post } from "../../src/sim/company/ledger";
import { GOSSIP } from "../../src/sim/systems/fieldwork";
import { SURVEYS } from "../../src/content/geography/surveys";
import { GameRuntime } from "../../src/app/runtime";
import { endAccount } from "../../src/ui/endAccount";

/**
 * The first-hour stabilization (after M10 Stage 2's played session): words that contradict their
 * labels, a driller whose unanswered counsel vanished, a world that ran on after the end, and an
 * end account that named nothing the player could act on.
 */
const cmd = (w: WorldState, type: string, payload: unknown = null) =>
  gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const ops = (w: WorldState) => operationsOf(w);

/** The played session's world: Big Hill's crest on the N. Bell survey, caving sand all the way down. */
const SEED = "ac901e6d25c2742e";
function spudded(): WorldState {
  const w = gameEngine.createWorld(SEED, CAMPAIGN_START);
  cmd(w, "lease.take", { surveyId: "A-174-7-2", offer: "asking" });
  cmd(w, "rig.spud", { x: 16.99, y: 7.15 });
  cmd(w, "rig.auto", { on: true });
  return w;
}

/** A runtime looking at a given world (the runtime normally makes its own). */
function runtimeOn(w: WorldState): GameRuntime {
  const rt = new GameRuntime(SEED);
  (rt as unknown as { world: WorldState }).world = w;
  (rt as unknown as { changed(): void }).changed();
  return rt;
}

describe("Beaumont's talk", () => {
  it("says what its stance is: favourable talk is never against the land, unfavourable never for it", () => {
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const w = gameEngine.createWorld((0x9055a000 + i).toString(16).padStart(16, "0"), CAMPAIGN_START);
      for (const s of SURVEYS.slice(0, 8)) {
        cmd(w, "fieldwork.consult", { surveyId: s.id, who: "gossip" });
        gameEngine.advance(w, w.time + 2 * MINUTES_PER_DAY);
      }
      for (const e of knowledgeOf(w).evidence) {
        if (e.kind !== "opinion" || e.from !== "gossip") continue;
        n++;
        const lines = [...GOSSIP.seep[e.stance], ...GOSSIP.plain[e.stance]];
        expect(lines).toContain(e.text);
      }
    }
    expect(n).toBeGreaterThan(40);
  });
});

describe("the driller's counsel is never lost", () => {
  it("advice left unanswered is announced as taken for 'drill on', counted, and stuck-tools counsel names the caving sand", () => {
    const w = spudded();
    const lapses: string[] = [];
    for (let i = 0; i < 400 && ops(w).well!.status !== "stuck"; i++) {
      // The player never answers: the clock stops for each question, and is simply started again.
      const r = gameEngine.advance(w, w.time + 60 * 4, { stopOnInterrupt: true });
      for (const e of r.events) {
        const m = String((e.data as { message?: string } | undefined)?.message ?? "");
        if (e.type === "company.notice" && /no word from you/.test(m)) lapses.push(m);
      }
    }
    expect(ops(w).well!.status).toBe("stuck");
    const stuckAdvice = ops(w).crew.pending?.text ?? "";
    expect(lapses.length).toBeGreaterThan(0);
    expect(lapses[0]).toMatch(/no pipe: I'll drill on with the hole open/);
    expect(ops(w).well!.unheeded?.case).toBe(lapses.filter((m) => /no pipe/.test(m)).length);
    expect(stuckAdvice).toMatch(/The tools are fast at \d+ ft/);
    expect(stuckAdvice).toMatch(/open sand caving on them, \d+ ft of it: once they're free, I'd run the/);
    // Unanswered while stuck: he says the crew is waiting on an order, and it is counted.
    const r = gameEngine.advance(w, w.time + 3 * 60);
    expect(r.events.some((e) => /no word from you, so no fishing job: the tools stay fast/.test(String((e.data as { message?: string } | undefined)?.message)))).toBe(true);
    expect(ops(w).well!.unheeded?.fish).toBe(1);
  });
});

describe("the end of the campaign", () => {
  /** Spend the cash and the credit, and let the company conclude. */
  function finished(): WorldState {
    const w = spudded();
    for (let i = 0; i < 400 && ops(w).well!.status !== "dry"; i++) {
      gameEngine.advance(w, w.time + MINUTES_PER_DAY, { stopOnInterrupt: true });
      if (ops(w).well!.status === "stuck" && !ops(w).well!.busy && ops(w).cash > 80) cmd(w, "rig.fish");
    }
    cmd(w, "bank.borrow", { cents: 30_000 });
    const o = (w.systems as unknown as Record<string, { ledger: Parameters<typeof post>[0] }>).operations!;
    const spend = balance(o.ledger, "cash");
    post(o.ledger, w.time, "operating", "Test: cash spent elsewhere", [{ account: "operating", cents: spend }, { account: "cash", cents: -spend }]);
    gameEngine.advance(w, w.time + 2 * MINUTES_PER_DAY, { stopOnInterrupt: true });
    expect(ops(w).outcome.ended).toBe("bankrupt");
    return w;
  }

  it("stops the clock: no speed runs it, and the player is told why", () => {
    const w = finished();
    const rt = runtimeOn(w);
    const t = w.time;
    for (const s of ["1x", "16x", "skip"] as const) {
      rt.setSpeed(s);
      rt.tick(5_000);
      expect(rt.snapshot().speed).toBe("paused");
      expect(rt.snapshot().time).toBe(t);
    }
    expect(rt.snapshot().status).toMatch(/company is finished: the clock has stopped/);
  });

  it("explains the end from the company's own records: the money, the choices and the ground, apart", () => {
    const w = finished();
    const why = endAccount(runtimeOn(w).snapshot());
    expect(why.money.join(" ")).toMatch(/abandoned at [\d,]+ ft when the money ran out|fishing job/);
    expect(why.choices.join(" ")).toMatch(/the driller advised running pipe/);
    expect(why.ground.join(" ")).toMatch(/the company never learned/);
    // Nothing from the ground the company did not see: no rock depth unless a hole met it, no word of where oil is.
    const all = [...why.money, ...why.choices, ...why.ground].join(" ");
    expect(all).not.toMatch(/caprock|salt dome|there was oil|there was no oil/i);
  });
});
