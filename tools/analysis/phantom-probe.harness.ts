import { it } from "vitest";
import { generateGeology, columnAt, rockAt } from "../../src/sim/geology/truth/model";
import { resolveRival } from "../../src/sim/hidden/rivals";
import { ftToM, mToFt } from "../../src/sim/math/units";
import { SURVEYS } from "../../src/content/geography/surveys";

it("phantom probe", () => {
  let oil = 0, phantom = 0, fixed = 0, thin = Infinity, mismatch = 0;
  for (let i = 0; i < 20; i++) {
    const seed = (0xa0000 + i * 7919).toString(16).padStart(16, "0");
    const g = generateGeology(seed as never);
    for (const s of SURVEYS) for (const [px, py] of s.poly) for (const f of [0.2, 0.5, 0.8]) {
      const cx = s.poly.reduce((a, p) => a + p[0], 0) / s.poly.length, cy = s.poly.reduce((a, p) => a + p[1], 0) / s.poly.length;
      const x = cx + (px - cx) * f, y = cy + (py - cy) * f;
      const out = resolveRival(seed, x, y, 2200, 1, 0, 0.5);
      if (out.result !== "oil") continue;
      oil++;
      const hc = columnAt(g, x, y, Math.ceil(ftToM(2200))).find((iv) => iv.fluid === "oil" || iv.fluid === "gas")!;
      thin = Math.min(thin, mToFt(hc.bottom - hc.top));
      const at = rockAt(g, x, y, ftToM(out.depthFt));
      if (!at.trap) phantom++;
      const mid = rockAt(g, x, y, (hc.top + hc.bottom) / 2);
      const fx = rockAt(g, x, y, ftToM(out.depthFt + 2));
      if (fx.trap) fixed++;
      if (fx.trap && mid.trap && `${fx.trap.domeId}:${fx.trap.formation}` !== `${mid.trap.domeId}:${mid.trap.formation}`) mismatch++;
    }
  }
  console.log({ oil, phantom, fixedPlus2: fixed, thinnestPayFt: thin, mismatch });
});
