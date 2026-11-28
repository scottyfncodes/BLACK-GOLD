/*
 * M9b investigation: can the lie of the shallow beds show a buried structure? Truth, measurement only.
 * For each structure with oil in reach and no surface sign (relief too low for a mound), how far is
 * the nearest settler's water well, and how much higher do the beds stand there than the regional
 * lie would put them? Analysis only; not part of CI.
 */
import { it } from "vitest";
import { printedMap } from "../../src/sim";
import { SURVEYS, insidePoly } from "../../src/content/geography/surveys";
import { columnAt, formationTop, generateGeology, isCharged, STACK } from "../../src/sim/geology/truth/model";
import { waterWells } from "../../src/sim/geology/truth/waterWells";

const FT = 3.2808;
const WILLIS = STACK.findIndex((f) => f.id === "willis"), LISSIE = STACK.findIndex((f) => f.id === "lissie");
const regional = (i: number, x: number, y: number) => STACK[i]!.top + STACK[i]!.dipS * y + STACK[i]!.dipE * x;

it("beds", () => {
  const seeds: string[] = []; for (let i = 0; seeds.length < 240 && i < 720; i++) { const s = (0xa0000 + i * 7919).toString(16).padStart(16, "0"); if (printedMap(s).hills[0]) seeds.push(s); }
  const lifts: number[] = [], liftAtWell: number[] = [], nearestOverR: number[] = [];
  let hidden = 0, withWell = 0, wellsReachWillis = 0, wells = 0;
  for (const s of seeds) {
    const t = generateGeology(s);
    const ww = waterWells(t);
    for (const w of ww) { wells++; if (w.depth > formationTop(t, WILLIS, w.x, w.y)) wellsReachWillis++; }
    for (const d of t.domes) {
      if (!isCharged(d) || d.relief > 0.4) continue;
      // oil in reach on it?
      let oil = false;
      for (let a = 0; a < 12 && !oil; a++) for (const r of [0.05, d.saltR + 0.1, d.saltR + d.flankW * 0.5]) { const x = d.x + Math.cos(a) * r, y = d.y + Math.sin(a) * r; if (!SURVEYS.some((sv) => insidePoly(sv.poly, x, y))) continue; const hc = columnAt(t, x, y, 800).find((iv) => iv.fluid === "oil"); if (hc && hc.top * FT <= 2500) { oil = true; break; } }
      if (!oil) continue;
      hidden++;
      lifts.push(Math.round((regional(WILLIS, d.x, d.y) - formationTop(t, WILLIS, d.x, d.y)) * FT));
      const near = ww.map((w) => ({ w, r: Math.hypot(w.x - d.x, w.y - d.y) })).sort((a, b) => a.r - b.r)[0]!;
      nearestOverR.push(+(near.r / d.upliftR).toFixed(2));
      if (near.r < d.upliftR * 1.2) { withWell++; const i = near.w.depth > formationTop(t, WILLIS, near.w.x, near.w.y) ? WILLIS : LISSIE; liftAtWell.push(Math.round((regional(i, near.w.x, near.w.y) - formationTop(t, i, near.w.x, near.w.y)) * FT)); }
    }
  }
  const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
  console.log(JSON.stringify({ hiddenStructuresWithOil: hidden, worlds: seeds.length, willisLiftOverCrestFt: [q(lifts, 0.1), q(lifts, 0.5), q(lifts, 0.9)], nearestWellOverUpliftRadius: [q(nearestOverR, 0.1), q(nearestOverR, 0.5), q(nearestOverR, 0.9)], withAWellWithin1_2UpliftRadii: withWell, liftAtThatWellFt: [q(liftAtWell, 0.1), q(liftAtWell, 0.5), q(liftAtWell, 0.9)], waterWells: wells, reachingTheWillis: wellsReachWillis }));
});
