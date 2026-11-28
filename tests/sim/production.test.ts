import { describe, expect, it } from "vitest";
import { baseRateCents } from "../../src/sim/company/haul";
import { CAMPAIGN_START, fromCalendar, gameEngine, MINUTES_PER_DAY, operationsOf, startOfNextMonth, type WorldState } from "../../src/sim";
import { canonicalJson } from "../../src/sim/core/hash";
import { recompute } from "../../src/sim/company/ledger";
import { oilPriceCents } from "../../src/sim/company/production";
import { creditLimitCents } from "../../src/sim/company/bank";
import { columnAt, generateGeology, isCharged } from "../../src/sim/geology/truth/model";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { noRunningSand } from "../helpers/ground";

const cmd = (w: WorldState, type: string, payload: unknown = null) =>
  gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
const ops = (w: WorldState) => operationsOf(w);

/** A seed and a leaseable site over shallow oil (found with truth, for the test only). */
function oilSite(fluid: "oil" | "gas"): { seed: string; x: number; y: number } {
  for (let i = 0; i < 400; i++) {
    const seed = (0x0b10000 + i).toString(16).padStart(16, "0");
    const t = generateGeology(seed);
    for (const d of t.domes.filter(isCharged))
      for (let a = 0; a < 16; a++)
        for (const r of [0, d.saltR + 0.05]) {
          const x = d.x + Math.cos((a / 16) * Math.PI * 2) * r, y = d.y + Math.sin((a / 16) * Math.PI * 2) * r;
          if (!SURVEYS.some((s) => insidePoly(s.poly, x, y))) continue;
          const hc = columnAt(t, x, y, 180).find((iv) => iv.fluid === "oil" || iv.fluid === "gas");
          if (hc?.fluid === fluid && noRunningSand(seed, x, y, hc.top * 3.2808)) return { seed, x, y };
        }
  }
  throw new Error("no site");
}

/** Lease, drill with the driller until the well comes in. */
function strike(site: { seed: string; x: number; y: number }): WorldState {
  const w = gameEngine.createWorld(site.seed, CAMPAIGN_START);
  const s = SURVEYS.find((x) => insidePoly(x.poly, site.x, site.y))!;
  cmd(w, "lease.take", { surveyId: s.id, offer: "asking" });
  cmd(w, "rig.spud", { x: site.x, y: site.y });
  gameEngine.advance(w, w.time + 3 * MINUTES_PER_DAY + 10);
  cmd(w, "rig.auto", { on: true });
  for (let d = 0; d < 120 && ops(w).well!.status !== "gusher" && ops(w).well!.status !== "dry"; d++) {
    gameEngine.advance(w, w.time + MINUTES_PER_DAY);
    if (ops(w).well!.status === "stuck") cmd(w, "rig.fish");
  }
  return w;
}

describe("production", () => {
  const oil = oilSite("oil");

  it("an uncapped gusher earns nothing; capping it costs money and starts the flow", () => {
    const w = strike(oil);
    expect(ops(w).well!.status).toBe("gusher");
    const cash = ops(w).cash;
    gameEngine.advance(w, w.time + 40 * MINUTES_PER_DAY);
    expect(ops(w).ledger.entries.some((e) => e.category === "production")).toBe(false);
    expect(ops(w).cash).toBe(cash);
    cmd(w, "prod.cap");
    expect(ops(w).production.producers).toHaveLength(1);
    expect(ops(w).cash).toBeCloseTo(cash - 80, 2);
  });

  it("the first producing well is acknowledged once, and recorded", () => {
    const w = strike(oil);
    expect(ops(w).outcome.firstOilAt).toBeNull();
    const r = gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type: "prod.cap", payload: null }] });
    const m = r.events.filter((e) => e.type === "company.milestone");
    expect(m).toHaveLength(1);
    expect(m[0]!.interrupt).toBe(true);
    expect(m[0]!.data).toMatchObject({ kind: "firstOil", message: expect.stringMatching(/first producing well/) });
    expect(ops(w).outcome.firstOilAt).toBe(w.time);
    expect(ops(w).outcome.firstOilWell).toBe(ops(w).well!.name);
    const later = gameEngine.advance(w, w.time + 60 * MINUTES_PER_DAY);
    expect(later.events.some((e) => e.type === "company.milestone")).toBe(false);
    expect(ops(w).outcome.endedAt).toBeNull();
  });

  it("a producing well raises what the bank will lend", () => {
    const w = strike(oil);
    const before = creditLimitCents(ops(w).bank, ops(w).production, oilPriceCents(w.time));
    expect(before).toBe(30_000); // a fifth of the rig's $1,500 on the books
    cmd(w, "prod.cap");
    gameEngine.advance(w, w.time + 2 * MINUTES_PER_DAY);
    expect(creditLimitCents(ops(w).bank, ops(w).production, oilPriceCents(w.time))).toBeGreaterThan(before);
  });

  it("sells each month in whole cents: oil at the railhead, hauling, one-eighth royalty", () => {
    const w = strike(oil);
    cmd(w, "prod.cap");
    gameEngine.advance(w, w.time + 70 * MINUTES_PER_DAY);
    const sales = ops(w).ledger.entries.filter((e) => e.memo.startsWith("Oil sold"));
    expect(sales.length).toBeGreaterThanOrEqual(2);
    for (const sale of sales) {
      const gross = sale.lines.find((l) => l.account === "oilSales")!.cents * -1;
      const price = oilPriceCents(sale.t - 1);
      expect(gross % price).toBe(0);
      const bbl = gross / price;
      // M10a: hauled at the going rate from the well, never less than its base rate nor more than four times it.
      const hauling = ops(w).ledger.entries.find((e) => e.t === sale.t && e.memo.startsWith("Hauling"))!;
      const haul = hauling.lines.find((l) => l.account === "hauling")!.cents;
      const p = ops(w).production.producers[0]!;
      const base = baseRateCents(p.x, p.y);
      expect(haul).toBeGreaterThanOrEqual(Math.floor(bbl * base) - bbl);
      expect(haul).toBeLessThanOrEqual(Math.ceil(bbl * base * 4) + bbl);
      const royalty = ops(w).ledger.entries.find((e) => e.t === sale.t && e.memo.startsWith("Royalty"))!;
      expect(royalty.lines.find((l) => l.account === "royalty")!.cents).toBe(Math.round(gross / 8));
    }
    // The month's account matches the books: production, sales and money apart.
    const m = ops(w).production.producers[0]!.lastMonth!;
    const last = sales.at(-1)!;
    expect(-last.lines.find((l) => l.account === "oilSales")!.cents).toBe(m.grossCents);
    expect(ops(w).ledger.entries.find((e) => e.t === last.t && e.memo.startsWith("Hauling"))!.lines.find((l) => l.account === "hauling")!.cents).toBe(m.haulCents);
    expect(recompute(ops(w).ledger)).toEqual(ops(w).ledger.balances);
  });

  it("counts the last day of a month in that month's sale", () => {
    const w = strike(oil);
    cmd(w, "prod.cap");
    // Run to just before a month boundary, note the month's barrels, then cross it.
    const now = w.time;
    let boundary = fromCalendar(1890, 1, 1);
    while (boundary <= now + 2 * MINUTES_PER_DAY) boundary = startOfNextMonth(boundary);
    // The barrels made from one month's start to the next, the last day included, are that month's sale.
    const start = (() => { let b = fromCalendar(1890, 1, 1); while (startOfNextMonth(b) < boundary) b = startOfNextMonth(b); return b; })();
    gameEngine.advance(w, Math.max(w.time, start));
    const cumAt = ops(w).production.producers[0]!.cumBbl - (start > now ? 0 : ops(w).production.producers[0]!.monthBbl);
    gameEngine.advance(w, boundary);
    const p = ops(w).production.producers[0]!;
    const sale = ops(w).ledger.entries.filter((e) => e.memo.startsWith("Oil sold")).at(-1)!;
    expect(sale.t).toBe(boundary);
    expect(p.months.at(-1)).toBe(p.cumBbl - cumAt);
    expect(-sale.lines.find((l) => l.account === "oilSales")!.cents).toBe(p.months.at(-1)! * oilPriceCents(boundary - 1));
  });

  it("gives identical books however time is stepped, including a two-year jump", () => {
    const run = (step: number) => {
      const w = strike(oil);
      cmd(w, "prod.cap");
      const until = w.time + 730 * MINUTES_PER_DAY;
      while (w.time < until) gameEngine.advance(w, Math.min(until, w.time + step));
      return w;
    };
    const a = run(730 * MINUTES_PER_DAY), b = run(MINUTES_PER_DAY), c = run(4321);
    expect(canonicalJson(ops(b).ledger)).toBe(canonicalJson(ops(a).ledger));
    expect(canonicalJson(ops(c).production)).toBe(canonicalJson(ops(a).production));
    // A sale every month the well made oil (open to the market it drains in months, as Gulf Coast wells did),
    // and the lease held by production all along.
    const months = ops(a).production.producers[0]!.months;
    expect(ops(a).ledger.entries.filter((e) => e.memo.startsWith("Oil sold")).length).toBe(months.filter((m) => m > 0).length);
    expect(months.filter((m) => m > 0).length).toBeGreaterThanOrEqual(6);
    const lease = ops(a).leases.leases[0]!;
    expect(lease.status).toBe("active");
    expect(lease.renewals).toBeGreaterThanOrEqual(1);
    expect(ops(a).ledger.entries.some((e) => e.memo.startsWith("Delay rental"))).toBe(false);
  });

  it("a gas well cannot be capped for sale", () => {
    const w = strike(oilSite("gas"));
    expect(ops(w).well!.outcome).toMatch(/^GAS/);
    expect(cmd(w, "prod.cap").events[0]!.type).toBe("command.rejected");
  });
});
