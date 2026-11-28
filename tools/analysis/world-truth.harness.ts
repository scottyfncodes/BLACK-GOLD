import { it } from "vitest";
import { generateGeology, columnAt } from "../../src/sim/geology/truth/model";
import { runningProfile, RUN_STEP_FT } from "../../src/sim/hidden/quicksand";
it("truth", () => {
  const seed = process.env.SEED!; const g = generateGeology(seed as never);
  const pts = JSON.parse(process.env.PTS!) as [number, number][];
  for (const [x, y] of pts) {
    const col = columnAt(g, x, y, 450).filter((iv) => iv.fluid !== "water" || iv.lithology !== "sand").map((iv) => `${Math.round(iv.top * 3.2808)}-${Math.round(iv.bottom * 3.2808)}ft ${iv.lithology}${iv.fluid ? "/" + iv.fluid : ""}`);
    const prof = runningProfile(seed as never, x, y); const run = prof.map((v, i) => (v > 0.35 ? i * RUN_STEP_FT : -1)).filter((v) => v >= 0);
    console.log(x.toFixed(2), y.toFixed(2), "| running sand ft:", run.length ? `${run[0]}…${run[run.length - 1]} (${run.length} steps)` : "none", "|", col.slice(0, 12).join("; "));
  }
  const oil: string[] = [];
  for (const d of g.domes) { const c = columnAt(g, d.x, d.y, 450).find((iv) => iv.fluid === "oil"); oil.push(`${d.id} (${d.x.toFixed(2)},${d.y.toFixed(2)}) oil:${c ? Math.round(c.top * 3.2808) + "ft" : "no"}`); }
  console.log(oil.join("\n"));
});
