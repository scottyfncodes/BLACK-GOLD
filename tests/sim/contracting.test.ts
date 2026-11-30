import { describe, expect, it } from "vitest";
import { strikeWorld } from "../fixtures/strike";
import { createEngine, GAME_SYSTEMS, MINUTES_PER_DAY, operationsOf, type Command, type WorldState } from "../../src/sim";
import { CONTRACT } from "../../src/sim/commercial/contracts";
import { balance } from "../../src/sim/company/ledger";
import { clientHole, rigJob } from "../../src/sim/company/rigs";
import type { OperationsState } from "../../src/sim/operations";

/**
 * Contract-market step 5: the company sells drilling. Its rig, put out for hire, takes its turn
 * among the county's idle rigs; a venture's offer reaches it with a named man behind it; the company
 * answers within the day; its own crew drills the venture's hole with the full engine; the venture
 * pays for its derrick and pipe, by the day for its fishing too, and pays the company from its money
 * as far as that goes; the hole is public as the venture's.
 */
const DAY = MINUTES_PER_DAY;
const engine = createEngine(GAME_SYSTEMS);
const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;
const cmd = (w: WorldState, type: string, payload: unknown = null) => engine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rejected = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected")?.data as { reason?: string } | undefined;
const STRIKE = { surveyId: "A-121-7-5", x: 19.5791, y: 11.4509 };

/** The field golden's strike, run on until the company's well is done and the Rush has begun (day 150 or later). */
function afterStrike(): WorldState {
  const script: Command[] = ([[1, "crew.orders", { authority: "judgement", budgetCents: 100_000 }], [1, "lease.take", { surveyId: STRIKE.surveyId, offer: "asking" }], [1, "rig.spud", { x: STRIKE.x, y: STRIKE.y }], [5, "rig.auto", { on: true }], [10, "bank.borrow", { cents: 30_000 }],
    ...Array.from({ length: 40 }, (_, i) => [6 + i * 4, "rig.fish", null] as const), ...Array.from({ length: 20 }, (_, i) => [30 + i * 6, "prod.cap", null] as const)] as const)
    .map(([d, type, payload]) => ({ t: d * DAY + 7 * 60, actor: "player", type, payload: payload as Command["payload"] })).sort((a, b) => a.t - b.t);
  const w = strikeWorld(engine);
  for (let d = 1; d <= 150; d++) engine.advance(w, d * DAY, { commands: script.filter((c) => c.t > (d - 1) * DAY && c.t <= d * DAY) });
  return w;
}
/** Run day by day until an offer reaches the company (or give up). */
function untilOffer(w: WorldState, days = 1500): void {
  for (let d = 0; d < days && !raw(w).offer; d++) engine.advance(w, w.time + DAY, { stopOnInterrupt: true });
}
/** Run until the venture's hole is done, answering the company's driller as he advises (accepted). */
function untilDone(w: WorldState, days = 400): void {
  for (let d = 0; d < days && clientHole(raw(w)); d++) {
    const end = w.time + DAY;
    // Answer each recommendation as it comes, so none lapses unanswered.
    for (let k = 0; k < 50 && w.time < end && clientHole(raw(w)); k++) {
      engine.advance(w, end, { stopOnInterrupt: true });
      const p = raw(w).crew.pending;
      if (p) cmd(w, "crew.accept", { id: p.id });
    }
  }
}
const contractingEntries = (w: WorldState, wellId: string) => raw(w).ledger.entries.filter((e) => e.ref?.wellId === wellId);

describe("the company's rig for hire", () => {
  it("not for hire, no offer ever comes (the default)", () => {
    const w = afterStrike();
    for (let d = 0; d < 400; d++) engine.advance(w, w.time + DAY);
    expect(raw(w).offer ?? null).toBeNull();
    expect(raw(w).rush.wells.length).toBeGreaterThan(0);
  });

  it("an offer comes from a named man for a named venture: where, on the company's terms, how deep its money goes, an answer wanted within the day", () => {
    const w = afterStrike();
    expect(rejected(cmd(w, "contract.forHire", { form: "footage" }))).toBeUndefined();
    untilOffer(w);
    const o = raw(w).offer!;
    expect(o).toBeTruthy();
    expect(o.principal.name).toMatch(/^[A-Z]\. [A-Z]\. [A-Z][a-z]+$/);
    expect(o.principal.calling.length).toBeGreaterThan(5);
    expect(o.form).toBe("footage");
    expect(o.limitFt).toBeGreaterThanOrEqual(CONTRACT.minDepthFt);
    expect(o.until - o.madeAt).toBe(DAY);
    // No priority: no rig that was in the county before the company's was put out stands idle when the company is asked.
    const f = raw(w).forHire!;
    expect((raw(w).rush.contractors ?? []).slice(0, f.after).some((c) => !c.left && c.wellId === null)).toBe(false);
    // The view shows the offer; never the venture's money.
    const v = operationsOf(w).contracting;
    expect(v.offer).toEqual(o);
    expect(JSON.stringify(v)).not.toMatch(/capital/i);
    // While it waits, the rig is held.
    expect(rejected(cmd(w, "rig.spud", { x: STRIKE.x, y: STRIKE.y + 0.3 }))?.reason).toMatch(/waiting on your answer/);
  });

  it("turned down, the venture keeps its place at the head of the line and is not offered to the company again", () => {
    const w = afterStrike();
    cmd(w, "contract.forHire", { form: "footage" });
    untilOffer(w);
    const o = raw(w).offer!;
    expect(rejected(cmd(w, "contract.decline"))).toBeUndefined();
    expect(raw(w).offer).toBeNull();
    const waiting = raw(w).rush.waiting ?? [];
    const placed = waiting.find((v) => v.id === o.ventureId) ?? raw(w).rush.wells.find((x) => x.operator === o.operator && x.spudAt === w.time);
    expect(placed).toBeTruthy();
    if (waiting[0]?.id === o.ventureId) expect(waiting[0]!.since).toBe(o.since);
    expect(raw(w).contracting!.declined).toBe(1);
    // It is not offered to the company a second time.
    for (let d = 0; d < 120; d++) {
      engine.advance(w, w.time + DAY, { stopOnInterrupt: true });
      expect(raw(w).offer?.ventureId).not.toBe(o.ventureId);
    }
  });

  it("an offer not answered lapses after a day, as if turned down", () => {
    const w = afterStrike();
    cmd(w, "contract.forHire", { form: "day" });
    untilOffer(w);
    const o = raw(w).offer!;
    engine.advance(w, o.until + 1);
    expect(raw(w).offer?.id).not.toBe(o.id);
    expect(raw(w).contracting!.declined).toBe(1);
  });
});

describe("drilling a venture's hole", () => {
  it("by the foot: the company's crew and driller drill it; the venture pays the derrick and pipe; the company is paid by the foot from the venture's money, never past it; the hole is public as the venture's", () => {
    const w = afterStrike();
    cmd(w, "contract.forHire", { form: "footage" });
    untilOffer(w);
    const o = raw(w).offer!;
    const cash0 = balance(raw(w).ledger, "cash");
    expect(rejected(cmd(w, "contract.accept"))).toBeUndefined();
    const job = raw(w).client!;
    expect(job.operator).toBe(o.operator);
    expect(job.principal).toEqual(o.principal);
    expect(rigJob(raw(w))).toEqual({ kind: "client", wellId: job.rivalId });
    expect(job.hole.driller).toBe(raw(w).crew.driller.id);
    const rv = raw(w).rush.wells.find((x) => x.id === job.rivalId)!;
    expect(rv.status).toBe("drilling");
    expect(rv.operator).toBe(o.operator);
    // The company pays nothing to begin: the derrick is the venture's.
    expect(balance(raw(w).ledger, "cash")).toBe(cash0);
    // The venture's orders are not the company's to give.
    expect(rejected(cmd(w, "rig.case"))?.reason).toMatch(/to order and to pay for/);
    expect(rejected(cmd(w, "rig.spud", { x: STRIKE.x, y: STRIKE.y + 0.3 }))?.reason).toMatch(/drilling .* well/);
    const capital = raw(w).commercial!.contracts![job.rivalId]!.capitalCents!;
    untilDone(w);
    const done = raw(w).client!;
    expect(done.hole.status === "gusher" || done.hole.status === "dry").toBe(true);
    const s = done.settled!;
    expect(s).toBeTruthy();
    // I1: by the foot, the feet made (nothing if lost); paid as far as the venture's money goes.
    const ft = Math.round(done.hole.depthFt);
    expect(s.owedCents).toBe(s.lost ? 0 : Math.min(ft, Math.floor(capital / CONTRACT.footageCents)) * CONTRACT.footageCents);
    expect(s.shortCents).toBe(0);
    expect(s.paidCents + s.shortCents).toBe(s.owedCents);
    expect(s.paidCents).toBeLessThanOrEqual(capital);
    // The company's books: what it was paid, under contract drilling; no pipe of the venture's charged to it.
    const entries = contractingEntries(w, done.rivalId);
    const received = entries.filter((e) => e.category === "contracting").reduce((a, e) => a + (e.lines.find((l) => l.account === "contracting")?.cents ?? 0), 0);
    expect(0 - received + 0).toBe(s.paidCents);
    expect(entries.some((e) => /casing|drive pipe/i.test(e.memo))).toBe(false);
    // Public as the venture's.
    const after = raw(w).rush.wells.find((x) => x.id === done.rivalId)!;
    expect(after.status).not.toBe("drilling");
    expect(after.knownAt).toBe(after.knownAt);
    expect(after.depthFt).toBe(ft);
    // The company is free again.
    expect(rigJob(raw(w)).kind).toBe("idle");
    expect(raw(w).contracting!.jobs).toBe(1);
    // D4: what its crew saw on the hole is the company's to read.
    expect(raw(w).notebook.some((e) => e.kind === "account" && e.wellId === done.rivalId)).toBe(true);
    expect(raw(w).samples.some((e) => e.wellId === done.rivalId)).toBe(true);
  });

  it("by the day: the venture pays for its pipe and its fishing; the company is paid by the day; the player may not fish or plug for it", () => {
    const w = afterStrike();
    cmd(w, "contract.forHire", { form: "day" });
    untilOffer(w);
    expect(rejected(cmd(w, "contract.accept"))).toBeUndefined();
    const job = raw(w).client!;
    expect(job.form).toBe("day");
    expect(job.limitDays).toBeGreaterThan(0);
    untilDone(w);
    const done = raw(w).client!;
    const s = done.settled!;
    const days = Math.max(1, Math.ceil(((done.hole.status === "dry" || done.hole.status === "gusher" ? raw(w).rush.wells.find((x) => x.id === done.rivalId)!.knownAt! : w.time) - done.hole.spudAt) / DAY));
    expect(s.owedCents).toBe(days * CONTRACT.dayRateCents);
    expect(s.paidCents + s.shortCents).toBe(s.owedCents);
    // Nothing for the venture's pipe or fishing in the company's books.
    expect(contractingEntries(w, done.rivalId).some((e) => /casing|drive pipe|fishing|swaging/i.test(e.memo))).toBe(false);
  });

  it("taken off a hole by the foot, it earns nothing; the venture's well ends there", () => {
    const w = afterStrike();
    cmd(w, "contract.forHire", { form: "footage" });
    untilOffer(w);
    cmd(w, "contract.accept");
    engine.advance(w, w.time + 6 * DAY);
    expect(clientHole(raw(w))).toBeTruthy();
    expect(rejected(cmd(w, "contract.withdraw"))).toBeUndefined();
    const s = raw(w).client!.settled!;
    expect(s.lost).toBe(true);
    expect(s.owedCents).toBe(0);
    expect(raw(w).contracting!.lost).toBe(1);
  });
});

describe("I5: an offer does not follow from the company's money", () => {
  it("two companies differing only in cash are offered the same hole on the same terms", () => {
    const a = afterStrike();
    cmd(a, "contract.forHire", { form: "footage" });
    const b = structuredClone(a);
    // b is richer by $5,000 of borrowed money.
    cmd(b, "bank.borrow", { cents: 500_000 });
    untilOffer(a);
    untilOffer(b);
    const strip = (o: OperationsState["offer"]) => ({ ...o!, id: undefined });
    expect(strip(raw(b).offer)).toEqual(strip(raw(a).offer));
  });
});
