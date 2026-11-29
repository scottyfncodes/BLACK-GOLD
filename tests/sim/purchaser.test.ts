import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createEngine, GAME_SYSTEMS, MINUTES_PER_DAY, operationsOf, type WorldState } from "../../src/sim";
import { decodeSave } from "../../src/app/save/format";
import { LINE, lineFor, tariffCents, worthALine } from "../../src/sim/company/purchaser";
import { askingTerms, publicNews } from "../../src/sim/company/leases";
import { SURVEYS, centroid } from "../../src/content/geography/surveys";
import { printedMap } from "../../src/sim/surface/print";

/**
 * M10b, the purchaser's gathering line: laid by a purchaser for its own reasons (the field's public
 * shipments would pay for it), at the documented tariff, loading, storage and sediment; any well in
 * its reach may run oil to it; the company may send a well's oil by the teams instead; it is taken
 * up when the field's runs no longer pay its keep. Never during a pre-M10 save's standing contract.
 */
const DAY = MINUTES_PER_DAY;
const engine = createEngine(GAME_SYSTEMS);
const fixture = JSON.parse(readFileSync("tests/fixtures/m10a-parity.json", "utf8")) as { save: unknown };
const ops = (w: WorldState) => operationsOf(w);
const cmd = (w: WorldState, type: string, payload: unknown = null) => engine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const rejected = (r: ReturnType<typeof cmd>) => r.events.find((e) => e.type === "command.rejected");

/** The field golden's two producing wells and its Rush, at the going rate (the contract ended). */
function field(): WorldState {
  const w = decodeSave(JSON.stringify(fixture.save), engine).world as WorldState;
  cmd(w, "haul.endContract");
  return w;
}
/** Run until a purchaser's line is open, or give up. */
function untilLine(w: WorldState): void {
  for (let i = 0; i < 24 && !(ops(w).haul?.lines ?? []).some((l) => l.takenUpAt === null && w.time >= l.openAt); i++) engine.advance(w, w.time + 30 * DAY);
}

describe("the documented terms", () => {
  it("charge 5¢ for a short run and a quarter-cent a mile beyond five miles; 5¢ to load; 3% sediment; 1¢ a month", () => {
    expect(tariffCents(2)).toBeCloseTo(5, 6);
    expect(tariffCents(9)).toBeCloseTo(6, 6);
    expect(LINE.loadingCents).toBeCloseTo(5, 6);
    expect(LINE.sediment).toBe(0.03);
    expect(LINE.storageCentsMonth).toBeCloseTo(1, 6);
  });

  it("a purchaser lays a line only where the field's shipments would pay for it; farther fields need more oil", () => {
    expect(worthALine(50, 0, 0).worth).toBe(false);
    const near = worthALine(400, 7.65, 9.77), far = worthALine(400, 25, 25);
    expect(far.costDollars).toBeGreaterThan(near.costDollars);
    expect(worthALine(5_000, 7.65, 9.77).worth).toBe(true);
  });
});

describe("a field and its purchaser", () => {
  it("lays a line once the field has shipped enough for long enough, opens it after laying, and the company's wells in reach run oil to it at the documented charges", () => {
    const w = field();
    untilLine(w);
    const line = ops(w).haul!.lines!.find((l) => l.takenUpAt === null)!;
    expect(line).toBeDefined();
    expect(line.openAt - line.laidAt).toBeGreaterThanOrEqual(LINE.layDays * DAY);
    const news = ops(w).haul!.lines!.length;
    expect(news).toBeGreaterThan(0);
    const inReach = ops(w).production.producers.filter((p) => lineFor([line], p.x, p.y));
    expect(inReach.length).toBeGreaterThan(0);
    engine.advance(w, w.time + 62 * DAY);
    const m = inReach[0]!.lastMonth!;
    expect(m.lineBbl).toBeGreaterThan(0);
    // 3% kept for sediment, and the line's charges at least its tariff and loading on every barrel run.
    // Deducted day by day, so the month is within a barrel a day of 3%.
    expect(Math.abs(m.sedimentBbl! - m.lineBbl! * 0.03)).toBeLessThanOrEqual(31);
    expect(m.lineCents!).toBeGreaterThanOrEqual(Math.floor(m.lineBbl! * (tariffCents(line.miles) + LINE.loadingCents)) - 31);
    expect(ops(w).ledger.entries.some((e) => e.memo.startsWith("Pipe line charges"))).toBe(true);
  });

  it("the company may send a well's oil by the teams instead; nothing obliges it to use the line", () => {
    const w = field();
    untilLine(w);
    const line = ops(w).haul!.lines!.find((l) => l.takenUpAt === null)!;
    const p = ops(w).production.producers.find((x) => lineFor([line], x.x, x.y))!;
    expect(rejected(cmd(w, "prod.ship", { wellId: p.wellId, by: "teams" }))).toBeUndefined();
    engine.advance(w, w.time + 62 * DAY);
    const q = ops(w).production.producers.find((x) => x.wellId === p.wellId)!;
    expect(q.lastMonth!.lineBbl ?? 0).toBe(0);
    expect(rejected(cmd(w, "prod.ship", { wellId: p.wellId, by: "line" }))).toBeUndefined();
  });

  it("is taken up when its runs no longer pay its keep, after the slow months, and says so in Beaumont", () => {
    const w = field();
    untilLine(w);
    // A line reaching no well at all (far out on the prairie): its runs are nothing, month after month.
    const idle = { ...ops(w).haul!.lines![0]!, id: "line-idle", x: 1, y: 1, laidAt: w.time, openAt: w.time, takenUpAt: null, monthRunsBbl: 0, lastMonthRunsBbl: 0, slowMonths: 0, opened: true };
    ops(w).haul!.lines!.push(idle);
    const r = engine.advance(w, w.time + (LINE.slowMonthsToTakeUp + 1) * 31 * DAY);
    expect(ops(w).haul!.lines!.find((l) => l.id === "line-idle")!.takenUpAt).not.toBeNull();
    expect(r.events.some((e) => /is taking up its line/.test(String((e.data as { message?: string })?.message)))).toBe(true);
  });

  it("no purchaser comes while a pre-M10 save's standing contract runs", () => {
    const w = decodeSave(JSON.stringify(fixture.save), engine).world as WorldState;
    engine.advance(w, w.time + 300 * DAY);
    expect(ops(w).haul!.lines ?? []).toEqual([]);
  });

  it("land within a line's reach asks more, and the plate prices land by the same public facts as the owner", () => {
    const w = field();
    untilLine(w);
    const line = ops(w).haul!.lines!.find((l) => l.takenUpAt === null)!;
    const survey = SURVEYS.map((s) => ({ s, d: Math.hypot(centroid(s.poly)[0] - line.x, centroid(s.poly)[1] - line.y) })).sort((a, b) => a.d - b.d)[0]!.s;
    const print = printedMap(w.seed);
    const withLine = askingTerms(survey, print, publicNews(ops(w)));
    const without = askingTerms(survey, print, { strikes: publicNews(ops(w)).strikes });
    expect(withLine.askingCents).toBeGreaterThan(without.askingCents);
    expect(withLine.reasons).toContain("a pipe line gathers nearby");
  });
});
