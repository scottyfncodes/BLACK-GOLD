/* How many worlds hold oil a cable-tool rig could reach on a leasable survey (truth; analysis only). */
import { it } from "vitest";
import { appendFileSync } from "node:fs";
import { printedMap } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
const N = Number(process.env.WORLDS ?? 240), SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1);
const seedN = (i: number) => (0xa0000 + i * 7919).toString(16).padStart(16, "0");
it("reach", () => {
  const seeds: string[] = [];
  for (let i = 0; seeds.length < N && i < N * 3; i++) if (printedMap(seedN(i) as never).hills[0]) seeds.push(seedN(i));
  for (const seed of seeds.filter((_, i) => i % SHARDS === SHARD)) {
    const t = generateGeology(seed as never);
    let best = Infinity, area = 0, pts = 0, nearHill = false;
    const hills = printedMap(seed as never).hills;
    for (const s of SURVEYS) {
      const xs = s.poly.map((p) => p[0]), ys = s.poly.map((p) => p[1]);
      for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.25) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.25) {
        if (!insidePoly(s.poly, x, y)) continue;
        pts++;
        const hc = columnAt(t, x, y, 450).find((iv) => iv.fluid === "oil" || iv.fluid === "gas");
        if (hc?.fluid !== "oil") continue;
        area++; best = Math.min(best, hc.top * 3.2808);
        if (hills.some((h) => Math.hypot(h.x - x, h.y - y) < h.radius * 1.5)) nearHill = true;
      }
    }
    appendFileSync(process.env.OUT!, JSON.stringify({ seed, reachable: best < Infinity, shallowestFt: Math.round(best), oilShare: +(area / pts).toFixed(4), nearHill }) + "\n");
  }
});
