/*
 * M10 Stage 1: oil above ground, modelled offline on the game's own fields. Analysis only; not in CI.
 * Run: IN=/path/fields-0.jsonl,... OUT=/path/m10.json [SENS=1] \
 *   npx vitest run --config tools/analysis/vitest.config.mjs --disableConsoleIntercept tools/analysis/m10-model.harness.ts
 *
 * Each field (from m10-extract.harness.ts) is replayed day by day for five years under the
 * PROPOSED M10 rules, with every figure from src/content/economy1890.ts:
 *  - wells flow up to their potential (the same tank arithmetic as the game: q0 in proportion to
 *    the oil left, shared tanks drawn together), or are pinched in to what the field can take away;
 *  - a field-wide hauling market, shared with other operators: wagons × trips a day (trips fall
 *    with distance to the railroad), a price per barrel-mile that rises when demand outruns the
 *    teams, and teams that come and go with demand, slowly;
 *  - other operators pinch to the wagons they get (they build no storage, as decided);
 *  - earthen pits (losses, fire), iron tanks (small losses, rarer fire), a pipeline to the
 *    railroad (capital by the mile, capacity, construction time, a running cost);
 *  - each investment is paid from the company's cash, in the order a strategy names, as soon as it
 *    can be afforded (no borrowing, so sequences and timing matter);
 *  - prices: the historical annual series, or bounded seeded uncertainty around it.
 * Nothing here changes the game. The fields' wells and their timing are the game's (exogenous to
 * the model: other operators' drilling does not respond to M10's prices; a stated limit).
 */
import { it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { fig } from "../../src/content/economy1890";
import { OIL_PRICES } from "../../src/sim";

type Tap = { well: string; tank: string; q0: number; day: number; company: boolean; wc?: number; x?: number; y?: number };
type FieldRow = { seed: string; railMiles: number; cashAtStrike: number; tanks: Record<string, { orig: number; drawn: number }>; passive: { taps: Tap[]; soldBbl: number }; offsets: { taps: Tap[]; soldBbl: number } };

/** The parameters a run uses: the table's working values, overridable for sensitivity. */
type P = Record<string, number>;
const BASE: P = {
  perMile: fig("haul.perMile").value, wagonBbl: fig("wagon.bbl").value, milesDay: fig("wagon.milesDay").value, teams: fig("teams.field").value, elasticity: fig("teams.premium").value,
  pipePerMile: fig("pipe.perMile").value, pipeCap: fig("pipe.capacity").value, pipeTariff: fig("pipe.tariff").value, pipeDays: fig("pipe.days").value,
  pitSize: fig("pit.capacity").value, pitCost: fig("pit.cost").value, pitLoss1: fig("pit.lossYear1").value, pitLoss2: fig("pit.lossLater").value, pitFire: fig("pit.fire").value,
  tankSize: fig("tank.iron.size").value, tankCost: fig("tank.iron.cost").value, tankLoss: fig("tank.loss").value, tankFire: fig("tank.fire").value,
  royalty: fig("royalty").value,
  /** Road miles per straight-line mile (estimated: section-line roads round the prairie). */
  roadFactor: 1.3,
  /** Days for the teams to come or go toward what the field needs (estimated). */
  teamLag: 60,
  /** The haul price never rises above this many times its base (estimated: $3–5 a barrel was the worst of Pennsylvania). */
  priceCap: 4,
  /** Seeded price uncertainty: σ of the log of each year's price around the historical (0 = history). */
  priceSigma: 0,
  /** Grandfathered: today's rule (150 bbl a well a day at a flat 20¢), for the first N days. */
  grandfather: 0,
  /** A charge per barrel whatever the distance: loading, barrels, the railhead (calibrated; 0 = distance only). */
  haulFixed: 0,
  /** The most teams the district can field however well hauling pays (estimated; 0 = no ceiling). */
  teamMax: 0,
  /** Trips a day in the wet months (Nov–Mar) as a share of the dry (estimated; 1 = roads never fail). */
  mud: 1,
};

type Build = "pit" | "tank" | "pipe";
interface Strategy { name: string; builds: Build[]; produceToStorage: boolean; holdForPrice?: "foresight" | "hindsight"; oldRule?: boolean }
const STRATEGIES: Strategy[] = [
  { name: "old rule (150/well, 20¢)", builds: [], produceToStorage: false, oldRule: true },
  { name: "teams only, pinch to them", builds: [], produceToStorage: false },
  { name: "pit", builds: ["pit"], produceToStorage: true },
  { name: "2 pits", builds: ["pit", "pit"], produceToStorage: true },
  { name: "4 pits", builds: ["pit", "pit", "pit", "pit"], produceToStorage: true },
  { name: "tank", builds: ["tank"], produceToStorage: true },
  { name: "2 tanks", builds: ["tank", "tank"], produceToStorage: true },
  { name: "pipeline", builds: ["pipe"], produceToStorage: false },
  { name: "pit, then pipeline", builds: ["pit", "pipe"], produceToStorage: true },
  { name: "pipeline, then pit", builds: ["pipe", "pit"], produceToStorage: true },
  { name: "tank, then pipeline", builds: ["tank", "pipe"], produceToStorage: true },
  { name: "pit, tank, pipeline", builds: ["pit", "tank", "pipe"], produceToStorage: true },
  { name: "pit, hold for the price (foresight)", builds: ["pit", "pit"], produceToStorage: true, holdForPrice: "foresight" },
  // A player who knows the real price history and holds oil for the years it rose, whatever the game's prices do.
  { name: "pit, hold by the history books (hindsight)", builds: ["pit", "pit"], produceToStorage: true, holdForPrice: "hindsight" },
];

/** A small deterministic generator per world (the model's own stream: fires, prices). */
function rng(seed: string, salt: string) {
  let h = 2166136261;
  for (const c of seed + salt) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let s = h >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function prices(seed: string, sigma: number): (year: number) => number {
  const r = rng(seed, "price");
  const shock: Record<number, number> = {};
  for (let y = 1890; y <= 1910; y++) { const z = Math.max(-2, Math.min(2, Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r()))); shock[y] = Math.exp(sigma * z); }
  return (year) => (OIL_PRICES[Math.min(1905, Math.max(1890, year))]! / 100) * (shock[year] ?? 1);
}

function run(f: FieldRow, plan: "passive" | "offsets", s: Strategy, p: P) {
  const taps = f[plan].taps;
  const left: Record<string, number> = {}, orig: Record<string, number> = {};
  for (const [k, t] of Object.entries(f.tanks)) { orig[k] = t.orig; left[k] = t.orig - t.drawn; }
  const miles = Math.max(0.5, f.railMiles * p.roadFactor!);
  const tripsPerTeam = Math.max(0.5, p.milesDay! / (2 * miles));
  const dryPerTeam = tripsPerTeam * p.wagonBbl!;
  const baseHaul = p.haulFixed! + p.perMile! * miles;
  const price = prices(f.seed, p.priceSigma!);
  const fire = rng(f.seed, `fire:${s.name}`);
  let teams = p.teams!;
  let cash = f.cashAtStrike;
  let capex = 0, sold = 0, lost = 0, burned = 0, fires = 0, haulPaid = 0, companyDrawn = 0, allDrawn = 0, bindDays = 0, choked = 0;
  const pits: { cap: number; stock: number; built: number }[] = [], tanks: { cap: number; stock: number }[] = [];
  let pipeFrom = Infinity;
  const queue = [...s.builds];
  const firstBuilt: Record<string, number> = {};
  for (let d = 0; d < 5 * 365; d++) {
    const year = 1890 + Math.floor(d / 365);
    const doy = d % 365, wet = doy < 90 || doy >= 305;
    const perTeam = dryPerTeam * (wet ? p.mud! : 1);
    // Build what the strategy names next, when the cash allows (keeping $300 to run on).
    const next = queue[0];
    if (next && d > 0) {
      const cost = next === "pit" ? p.pitSize! * p.pitCost! : next === "tank" ? p.tankSize! * p.tankCost! : p.pipePerMile! * miles;
      if (cash - 300 >= cost) {
        cash -= cost; capex += cost; queue.shift();
        if (next === "pit") pits.push({ cap: p.pitSize!, stock: 0, built: d });
        if (next === "tank") tanks.push({ cap: p.tankSize!, stock: 0 });
        if (next === "pipe") pipeFrom = d + p.pipeDays!;
        firstBuilt[next] ??= d;
      }
    }
    // Potential flow of every well open today (the game's tank arithmetic), drawn together.
    const open = taps.filter((t) => t.day <= d);
    const pot = new Map<string, number>();
    // Potential in barrels of oil: the well's flow less its water (the game sells only the oil).
    for (const t of open) { const o = orig[t.tank] || 1; pot.set(t.well, Math.max(0, Math.min(left[t.tank]!, (t.q0 * left[t.tank]!) / o)) * (1 - (t.wc ?? 0))); }
    const companyPot = open.filter((t) => t.company).reduce((a, t) => a + pot.get(t.well)!, 0);
    const rivalPot = open.filter((t) => !t.company).reduce((a, t) => a + pot.get(t.well)!, 0);
    const gf = s.oldRule || d < p.grandfather!;
    const pipeCap = d >= pipeFrom ? p.pipeCap! : 0;
    const stored = pits.reduce((a, x) => a + x.stock, 0) + tanks.reduce((a, x) => a + x.stock, 0);
    const room = pits.reduce((a, x) => a + x.cap - x.stock, 0) + tanks.reduce((a, x) => a + x.cap - x.stock, 0);
    // Holding for the price: with foresight, keep stored oil while next year pays better.
    const hist = (y: number) => OIL_PRICES[Math.min(1905, Math.max(1890, y))]!;
    const hold = (s.holdForPrice === "foresight" && price(year + 1) > price(year) * 1.1) || (s.holdForPrice === "hindsight" && hist(year + 1) > hist(year) * 1.1);
    // The company's wish: move what it can produce (and its stock, unless holding), less what the pipeline takes.
    const want = Math.max(0, companyPot + (hold ? 0 : stored) - pipeCap);
    // Hauling: today's rule for a grandfathered company (its own teams, 150 a well at 20¢), or the shared market.
    let haulCo: number, haulPrice = 0.2, rivalHaul: number;
    const capacity = teams * perTeam;
    if (gf) {
      // Other operators, under today's rule, haul 150 a well too (the game's HAUL_LIMIT_BBL, per well).
      rivalHaul = open.filter((t) => !t.company).reduce((a, t) => a + Math.min(150, pot.get(t.well)!), 0);
      // The game hauls 150 bbl of fluid a well and sells its oil: in oil, 150 × (1 − water cut).
      haulCo = Math.min(want, open.filter((t) => t.company).reduce((a, t) => a + 150 * (1 - (t.wc ?? 0)), 0));
    } else {
      const demand = want + rivalPot;
      const share = demand > capacity ? capacity / demand : 1;
      haulCo = want * share; rivalHaul = rivalPot * share;
      if (demand > capacity) bindDays++;
      haulPrice = Math.min(p.priceCap! * baseHaul, baseHaul * (1 + p.elasticity! * Math.max(0, demand / Math.max(1, capacity) - 1)));
      // The teams drift toward what the field needs (and fall back when it needs less), never below the town's own.
      const goal = Math.max(p.teams!, demand / perTeam);
      teams += ((p.teamMax! > 0 ? Math.min(p.teamMax!, goal) : goal) - teams) / p.teamLag!;
    }
    // Produce: what can be moved out (teams + pipeline) plus, if storing, what the storage can take; the rest is pinched in.
    const outflow = haulCo + pipeCap;
    const produce = Math.min(companyPot, s.produceToStorage ? outflow + room : Math.min(companyPot, outflow));
    choked += companyPot - produce;
    // Fresh oil goes out first; any surplus to storage (tanks first, they lose least); spare outflow drains storage (pits first).
    // Holding for the price, fresh oil fills the storage first and only the rest is sold.
    let toMarket = hold ? Math.max(0, produce - room) : Math.min(produce, outflow), surplus = produce - toMarket;
    for (const t of tanks) { const a = Math.min(surplus, t.cap - t.stock); t.stock += a; surplus -= a; }
    for (const x of pits) { const a = Math.min(surplus, x.cap - x.stock); x.stock += a; surplus -= a; }
    let spare = hold ? 0 : outflow - toMarket;
    for (const x of pits) { const a = Math.min(spare, x.stock); x.stock -= a; spare -= a; toMarket += a; }
    for (const t of tanks) { const a = Math.min(spare, t.stock); t.stock -= a; spare -= a; toMarket += a; }
    // Draw the tanks: company in proportion to its wells' potential, other operators what they haul.
    for (const t of open) {
      const share = t.company ? (companyPot > 0 ? produce * (pot.get(t.well)! / companyPot) : 0) : (rivalPot > 0 ? rivalHaul * (pot.get(t.well)! / rivalPot) : 0);
      // The tank gives oil and water together: drawn by the fluid, as the game draws it.
      const take = Math.min(left[t.tank]!, share / (1 - (t.wc ?? 0)));
      left[t.tank]! -= take; allDrawn += take; if (t.company) companyDrawn += take;
    }
    // Losses and fire, where oil is held.
    for (const x of pits) {
      const rate = (d - x.built < 365 ? p.pitLoss1! : p.pitLoss2!) / 365;
      const l = x.stock * rate; x.stock -= l; lost += l;
      if (x.stock > 0 && fire() < p.pitFire! / 365) { burned += x.stock; x.stock = 0; fires++; }
    }
    for (const t of tanks) {
      const l = (t.stock * p.tankLoss!) / 365; t.stock -= l; lost += l;
      if (t.stock > 0 && fire() < p.tankFire! / 365) { burned += t.stock; t.stock = 0; fires++; capex += 0.3 * t.cap * p.tankCost!; cash -= 0.3 * t.cap * p.tankCost!; }
    }
    // Sell what reached the railroad: the year's price, less the royalty, the haul, and the line's running cost.
    const piped = Math.min(pipeCap, toMarket), hauled = toMarket - piped;
    const pr = price(year);
    const rev = toMarket * pr * (1 - p.royalty!);
    const cost = hauled * (gf ? 0.2 : haulPrice) + piped * p.pipeTariff! * 0.25;
    haulPaid += cost; cash += rev - cost; sold += toMarket;
  }
  const stock = pits.reduce((a, x) => a + x.stock, 0) + tanks.reduce((a, x) => a + x.stock, 0);
  return {
    strategy: s.name, cash: Math.round(cash), stockValue: Math.round(stock * price(1895) * (1 - p.royalty!)), capex: Math.round(capex), sold: Math.round(sold), lost: Math.round(lost), burned: Math.round(burned), fires,
    choked: Math.round(choked), haulPaid: Math.round(haulPaid), share: allDrawn ? +(companyDrawn / allDrawn).toFixed(3) : 1, bindDays, firstBuilt,
  };
}

it("model", () => {
  const rows: FieldRow[] = (process.env.IN ?? "").split(",").filter(Boolean).flatMap((f) => readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)));
  const out: Record<string, unknown>[] = [];
  const variants: [string, P][] = [["base", BASE]];
  if (process.env.SENS) {
    const v = (k: string, vals: number[]) => vals.map((x) => [`${k}=${x}`, { ...BASE, [k]: x }] as [string, P]);
    variants.push(
      ...v("pipePerMile", [1500, 10000]), ...v("teams", [10, 60]), ...v("elasticity", [0.5, 2]), ...v("pitFire", [0.01, 0.1]),
      ...v("pitCost", [0.01, 0.06]), ...v("tankCost", [0.3, 0.8]), ...v("perMile", [0.018, 0.056]), ...v("priceSigma", [0.15, 0.3]),
      ...v("teamMax", [40, 80]), ...v("mud", [0.5, 0.25]), ...v("teamLag", [20, 180]),
      ["grandfather=365", { ...BASE, grandfather: 365 }],
      ["scarce: teamMax=40, mud=0.5", { ...BASE, teamMax: 40, mud: 0.5 }],
      ...v("perMile", [0.1, 0.25]),
      // Income-neutral at the median field (1.9 miles, 2.47 road miles): 0.2 − 0.037 × 2.47 ≈ 0.109.
      ["terminal: haulFixed=0.109", { ...BASE, haulFixed: 0.109 }],
      ["terminal, scarce", { ...BASE, haulFixed: 0.109, teamMax: 40, mud: 0.5 }],
      ["terminal, teams=10", { ...BASE, haulFixed: 0.109, teams: 10 }],
      // Documented storage costs (Mineral Resources 1901 p.577; 1904 p.716): earthen 7.2¢ (1901), 13¢ (1901–04); iron 25¢.
      ["documented: terminal, pit 7.2¢, iron 25¢", { ...BASE, haulFixed: 0.109, pitCost: 0.072, tankCost: 0.25 }],
      ["documented: terminal, pit 13¢, iron 25¢", { ...BASE, haulFixed: 0.109, pitCost: 0.13, tankCost: 0.25 }],
      ["documented 7.2¢, scarce teams, wet roads", { ...BASE, haulFixed: 0.109, pitCost: 0.072, tankCost: 0.25, teamMax: 40, mud: 0.5 }],
      ["documented 7.2¢, teams=10", { ...BASE, haulFixed: 0.109, pitCost: 0.072, tankCost: 0.25, teams: 10 }],
      ["boom rates: perMile=0.15, teamMax=40, mud=0.5", { ...BASE, perMile: 0.15, teamMax: 40, mud: 0.5 }],
      ["scarce, priceSigma=0.3", { ...BASE, teamMax: 40, mud: 0.5, priceSigma: 0.3 }],
    );
  }
  const only = process.env.VARIANTS?.split("|");
  for (const [name, p] of variants.filter(([n]) => !only || only.includes(n))) for (const f of rows) for (const plan of ["passive", "offsets"] as const) {
    const res = STRATEGIES.filter((s) => name === "base" || !s.oldRule || name.startsWith("grandfather")).map((s) => run(f, plan, s, p));
    out.push({ variant: name, seed: f.seed, plan, railMiles: f.railMiles, wells: f[plan].taps.filter((t) => t.company).length, rivals: f[plan].taps.filter((t) => !t.company).length, potential: f[plan].taps.filter((t) => t.company && t.day === 0).reduce((a, t) => a + t.q0, 0), gameSold: f[plan].soldBbl, results: res });
  }
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out));
});
