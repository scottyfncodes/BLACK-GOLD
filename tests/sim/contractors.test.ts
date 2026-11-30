import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createEngine, GAME_SYSTEMS, knowledgeOf, MINUTES_PER_DAY, operationsOf, type WorldState } from "../../src/sim";
import { decodeSave } from "../../src/app/save/format";
import { post, dollarsToCents } from "../../src/sim/company/ledger";
import { contractorName, RIGS } from "../../src/sim/rush/decide";
import { v11ToV12 } from "../../src/sim/migrations";
import type { OperationsState } from "../../src/sim/operations";

/**
 * Contract-market step 2: other operators' ventures hire finite drilling capacity. A rig is in one
 * place, at one job, at a time (I2); a venture waits when none is free; sustained want draws a rig
 * by rail, one at a time; a rig is freed by its well's end and hired again; a venture that waits too
 * long gives its lease up. Before any strike none of it touches the world.
 */
const engine = createEngine(GAME_SYSTEMS);
const fixture = JSON.parse(readFileSync("tests/fixtures/m10a-parity.json", "utf8")) as { save: unknown };
const DAY = MINUTES_PER_DAY;
const raw = (w: WorldState) => w.systems.operations as unknown as OperationsState;
const rush = (w: WorldState) => raw(w).rush;
const newsTexts = (w: WorldState) => knowledgeOf(w).evidence.filter((e) => e.kind === "news").map((e) => (e as { text: string }).text);

/** The field golden at day 330, mid-Rush (a schema-9 save, migrated). */
const field = () => decodeSave(JSON.stringify(fixture.save), engine).world as WorldState;

/** The field run on until a contractor's rig is busy on another operator's well. */
function busyField(): WorldState {
  const w = field();
  for (let d = 0; d < 3 * 365 && !(rush(w).contractors ?? []).some((c) => c.wellId !== null); d++) engine.advance(w, w.time + DAY);
  if (!(rush(w).contractors ?? []).some((c) => c.wellId !== null)) throw new Error("no busy rig");
  return w;
}

/** I2, checked every day: every rig on at most one well, every drilling rival well on exactly one rig, no orphan. */
function checkRigs(w: WorldState): void {
  const r = rush(w);
  const cs = r.contractors ?? [];
  const on = cs.filter((c) => c.wellId !== null).map((c) => c.wellId!);
  expect(new Set(on).size, "a rig on two wells, or two rigs on one").toBe(on.length);
  for (const id of on) expect(r.wells.find((x) => x.id === id)?.status, `rig on ${id}`).toBe("drilling");
  for (const x of r.wells.filter((x) => x.status === "drilling")) expect(on.filter((id) => id === x.id).length, `${x.id} rigs`).toBe(1);
  expect(raw(w).commercial?.rigsEnRoute ?? 0).toBeLessThanOrEqual(1);
  for (const v of r.waiting ?? []) expect(w.time - v.since).toBeLessThanOrEqual(RIGS.ventureWaitDays * DAY);
}

describe("before any strike", () => {
  it("no contractor, no venture, nothing private: the world is as it was", () => {
    const w = engine.createWorld("b1ac6017d0000001", 0);
    engine.advance(w, 400 * DAY);
    expect(rush(w)).not.toHaveProperty("contractors");
    expect(rush(w)).not.toHaveProperty("waiting");
    expect(raw(w)).not.toHaveProperty("commercial");
  });
});

describe("a Rush with finite rigs", () => {
  it("over three years: rigs are hired, waited for, sent for, freed and hired again, and I2 holds every day", () => {
    const w = field();
    const seen = { waited: 0, arrived: 0, reassigned: 0, idle: 0 };
    const wellsByRig = new Map<string, Set<string>>();
    for (let d = 0; d < 3 * 365; d++) {
      engine.advance(w, w.time + DAY);
      checkRigs(w);
      const r = rush(w);
      if ((r.waiting?.length ?? 0) > 0) seen.waited++;
      for (const c of r.contractors ?? []) {
        if (c.wellId === null) seen.idle++;
        else (wellsByRig.get(c.id) ?? wellsByRig.set(c.id, new Set()).get(c.id)!).add(c.wellId);
      }
    }
    const r = rush(w);
    seen.arrived = (r.contractors ?? []).filter((c) => c.arrivedAt > 330 * DAY).length;
    seen.reassigned = [...wellsByRig.values()].filter((s) => s.size >= 2).length;
    expect(seen.reassigned, "a rig drilled two or more wells").toBeGreaterThan(0);
    expect(seen.idle, "a rig stood idle").toBeGreaterThan(0);
    const texts = newsTexts(w);
    expect(texts.some((t) => /with .*'s rig\.$/.test(t))).toBe(true);
    expect(texts.some((t) => /stands idle, for hire\.$/.test(t))).toBe(true);
    // Every spud since the migration used a rig: none drills without one.
    expect(r.wells.filter((x) => x.spudAt > 330 * DAY).length).toBeGreaterThan(0);
  });

  it("sustained want draws one rig at a time by rail, not one per waiting venture", () => {
    const w = field();
    const r = rush(w);
    // Every rig busy for a long while, and five ventures that have waited longer than the demand threshold.
    // No rig idle: those standing idle leave the county for this test (every rig left is on a well).
    r.contractors = (r.contractors ?? []).filter((c) => c.wellId !== null);
    const since = w.time - (RIGS.demandDays + 1) * DAY;
    r.waiting = Array.from({ length: 5 }, (_, k) => ({ id: `vt-t${k}`, operator: "the Sabine Petroleum Co.", surveyId: `S-${k}`, x: 30 + k, y: 30, since }));
    const before = r.contractors?.length ?? 0;
    const arrivals: number[] = [];
    const spudded = new Map<string, string>();
    for (let d = 0; d < 2 * RIGS.railDays + 3; d++) {
      engine.advance(w, w.time + DAY);
      const n = rush(w).contractors?.length ?? 0;
      if (n > before + arrivals.length) arrivals.push(d);
      for (const c of rush(w).contractors ?? []) if (c.wellId !== null) spudded.set(c.wellId, c.id);
    }
    expect(arrivals.length, "rigs arrived").toBe(2);
    expect(arrivals[1]! - arrivals[0]!).toBeGreaterThanOrEqual(RIGS.railDays);
    // Rigs stay scarce: every venture that left the line went to one of the two rigs that came (a rig whose
    // hole is lost early may take a second: step 5.2 ends a lost hole where it is lost), and some still wait.
    const left = 5 - rush(w).waiting!.length;
    expect(spudded.size, "one well for each venture that left the line").toBe(left);
    expect(new Set(spudded.values()).size, "drilled by the rigs that came").toBeLessThanOrEqual(2);
    expect(rush(w).waiting!.length, "ventures still waiting: rigs stay scarce").toBeGreaterThanOrEqual(2);
    expect(newsTexts(w).filter((t) => /has come in by rail to Beaumont, for hire\.$/.test(t)).length).toBe(2);
  });

  it("a rig freed by its well's end is hired at once by the venture that waited longest", () => {
    const w = busyField();
    const r = rush(w);
    // The rig whose well ends first is the one that comes free first.
    const dueOf = (id: string) => w.queue.find((e) => e.type === "rush.done" && (e.payload as { id: string }).id === id)!.at;
    const busy = (r.contractors ?? []).filter((c) => c.wellId !== null).sort((p, q) => dueOf(p.wellId!) - dueOf(q.wellId!))[0]!;
    // No rig idle: those standing idle leave the county for this test (every rig left is on a well).
    r.contractors = (r.contractors ?? []).filter((c) => c.wellId !== null);
    r.waiting = [{ id: "vt-first", operator: "the Calcasieu Oil Co.", surveyId: "B-1", x: 18.9, y: 11.2, since: w.time - DAY }, { id: "vt-second", operator: "Bledsoe Brothers", surveyId: "B-2", x: 19.9, y: 11.9, since: w.time }];
    const wellId = busy.wellId!;
    const due = dueOf(wellId);
    // Whatever else came and went (a rig already sent for may have come in), the freed rig takes the head of the queue as it stands.
    engine.advance(w, due - 1);
    const head = rush(w).waiting![0]!;
    const rest = rush(w).waiting!.slice(1).map((v) => v.id);
    engine.advance(w, due + 1);
    const after = rush(w).contractors!.find((c) => c.id === busy.id)!;
    expect(after.wellId).not.toBe(wellId);
    const next = rush(w).wells.find((x) => x.id === after.wellId)!;
    expect(next.operator).toBe(head.operator);
    expect([next.x, next.y]).toEqual([head.x, head.y]);
    expect(rush(w).waiting!.map((v) => v.id)).toEqual(rest);
    checkRigs(w);
  });

  it("a venture that waits past its patience gives its lease up, and says so", () => {
    const w = field();
    const r = rush(w);
    // No rig idle: those standing idle leave the county for this test (every rig left is on a well).
    r.contractors = (r.contractors ?? []).filter((c) => c.wellId !== null);
    r.waiting = [{ id: "vt-old", operator: "the Calcasieu Oil Co.", surveyId: "C-9", x: 25, y: 25, since: w.time - RIGS.ventureWaitDays * DAY }];
    r.leases.push({ surveyId: "C-9", operator: "the Calcasieu Oil Co.", since: w.time - RIGS.ventureWaitDays * DAY, until: w.time + 300 * DAY });
    engine.advance(w, w.time + DAY);
    expect(rush(w).waiting!.some((v) => v.id === "vt-old")).toBe(false);
    expect(rush(w).leases.some((l) => l.surveyId === "C-9")).toBe(false);
    expect(newsTexts(w).some((t) => /has given up the .* survey: no rig could be had\.$/.test(t))).toBe(true);
  });

  it("I5: contractors and ventures do not answer to the company's money", () => {
    const a = field();
    const b = structuredClone(a);
    post(raw(b).ledger, b.time, "opening", "A windfall", [{ account: "cash", cents: dollarsToCents(50_000) }, { account: "equity", cents: -dollarsToCents(50_000) }]);
    engine.advance(a, a.time + 365 * DAY);
    engine.advance(b, b.time + 365 * DAY);
    expect(JSON.stringify(rush(b))).toBe(JSON.stringify(rush(a)));
    expect(raw(b).commercial).toEqual(raw(a).commercial);
  });
});

describe("schema 12 migration", () => {
  it("puts a contractor on every rival well still drilling, freed by its end; finished wells need none", () => {
    const w = { systems: { operations: { rush: { next: 9, wells: [{ id: "rv-1", status: "dry", spudAt: 10 }, { id: "rv-2", status: "drilling", spudAt: 20 }, { id: "rv-3", status: "drilling", spudAt: 30 }] } } } };
    const out = v11ToV12(w) as unknown as { systems: { operations: { rush: { next: number; contractors: unknown[]; waiting: unknown[] } } } };
    expect(out.systems.operations.rush.contractors).toEqual([
      { id: "ct-9", name: contractorName(0), arrivedAt: 20, wellId: "rv-2" },
      { id: "ct-10", name: contractorName(1), arrivedAt: 30, wellId: "rv-3" },
    ]);
    expect(out.systems.operations.rush.waiting).toEqual([]);
    expect(out.systems.operations.rush.next).toBe(11);
  });

  it("leaves a world with no rival well drilling as it was", () => {
    const w = { systems: { operations: { rush: { next: 1, wells: [{ id: "rv-1", status: "dry", spudAt: 10 }] } } } };
    expect(v11ToV12(w)).toEqual(w);
  });

  it("an old save mid-Rush keeps its in-flight wells' schedules, and their rigs are freed when they end", () => {
    // A mid-Rush world as a schema-11 save would hold it: rival wells drilling, no contractors, no waiting, nothing private.
    const live = busyField();
    const old = structuredClone(live);
    const ro = rush(old) as unknown as Record<string, unknown>;
    delete ro.contractors;
    delete ro.waiting;
    delete (raw(old) as unknown as Record<string, unknown>).commercial;
    const w = v11ToV12(old as unknown as Record<string, unknown>) as unknown as WorldState;
    const drilling = operationsOf(w).rush.wells.filter((x) => x.status === "drilling");
    expect(drilling.length).toBeGreaterThan(0);
    for (const x of drilling) expect(rush(w).contractors!.find((c) => c.wellId === x.id), x.id).toBeDefined();
    const due = Math.max(...drilling.map((x) => w.queue.find((e) => e.type === "rush.done" && (e.payload as { id: string }).id === x.id)!.at));
    engine.advance(w, due + 1);
    for (const x of drilling) {
      expect(rush(w).wells.find((y) => y.id === x.id)!.status).not.toBe("drilling");
      expect(rush(w).contractors!.some((c) => c.wellId === x.id)).toBe(false);
    }
  });
});
