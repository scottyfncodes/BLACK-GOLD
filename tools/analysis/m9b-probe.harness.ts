/*
 * M9b: the geologist's reading of the settlers' logs alone, at the start of a campaign, against the
 * ground (truth, measurement only). Analysis only; not part of CI.
 */
import { it } from "vitest";
import { CAMPAIGN_START, gameEngine, knowledgeOf, MINUTES_PER_DAY, printedMap, readBeds, type WorldState } from "../../src/sim";
import { generateGeology, isCharged } from "../../src/sim/geology/truth/model";
const cmd = (w: WorldState, type: string, payload: unknown = null) => gameEngine.advance(w, w.time, { commands: [{ t: w.time, actor: "player", type, payload: payload as never }] });
it("probe", () => {
  const N = Number(process.env.WORLDS ?? 60);
  const seeds: string[] = []; for (let i = 0; seeds.length < N && i < N * 3; i++) { const s = (0xa0000 + i * 7919).toString(16).padStart(16, "0"); if (printedMap(s as never).hills[0]) seeds.push(s); }
  const tally = { worlds: 0, logs: 0, judged: 0, highs: 0, onStructure: 0, onCharged: 0, onHidden: 0, falseHighs: 0, hiddenOilStructures: 0, hiddenFound: 0 };
  const excess: number[] = [];
  const sweep: Record<number, { highs: number; onStructure: number; onVisible: number; onHidden: number; hiddenCharged: number; falseHighs: number; hiddenChargedFound: Set<string> | number }> = {};
  for (const seed of seeds) {
    const w = gameEngine.createWorld(seed as never, CAMPAIGN_START);
    (w.systems.operations as unknown as { ledger: { balances: Record<string, number> } }).ledger.balances.cash = 1_000_000;
    for (const well of printedMap(seed as never).wells) { cmd(w, "fieldwork.inquire", { wellId: well.id }); for (let k = 0; k < 5 && knowledgeOf(w).task; k++) gameEngine.advance(w, w.time + MINUTES_PER_DAY); }
    // The same logs, read at other thresholds (what a bolder or more cautious geologist would call high).
    for (const thr of [30, 40, 50, 60, 80]) {
      const r = readBeds(knowledgeOf(w).evidence, thr);
      const t = generateGeology(seed as never);
      const s = (sweep[thr] ??= { highs: 0, onStructure: 0, onVisible: 0, onHidden: 0, hiddenCharged: 0, falseHighs: 0, hiddenChargedFound: new Set<string>() as Set<string> | number });
      for (const h of r.highs) {
        s.highs++;
        const d = t.domes.map((dm) => ({ dm, r: Math.hypot(dm.x - h.x, dm.y - h.y) })).sort((a, c) => a.r - c.r)[0]!;
        if (d.r <= d.dm.upliftR) { s.onStructure++; if (d.dm.relief > 0.4) s.onVisible++; else { s.onHidden++; if (isCharged(d.dm)) (s.hiddenChargedFound as Set<string>).add(seed + d.dm.id); } } else s.falseHighs++;
      }
    }
    cmd(w, "fieldwork.beds", {});
    for (let k = 0; k < 12 && knowledgeOf(w).task; k++) gameEngine.advance(w, w.time + MINUTES_PER_DAY);
    const b = knowledgeOf(w).evidence.filter((e) => e.kind === "beds").pop() as unknown as { logs: number; lie: string | null; highs: { x: number; y: number; sandFt: number; lieFt: number }[] } | undefined;
    tally.worlds++;
    if (!b) continue;
    tally.logs += b.logs;
    if (b.lie) tally.judged++;
    const t = generateGeology(seed as never);
    const hiddenOil = t.domes.filter((d) => isCharged(d) && d.relief <= 0.4);
    tally.hiddenOilStructures += hiddenOil.length;
    const found = new Set<string>();
    for (const h of b.highs) {
      tally.highs++;
      excess.push(h.lieFt - h.sandFt);
      const d = t.domes.map((dm) => ({ dm, r: Math.hypot(dm.x - h.x, dm.y - h.y) })).sort((a, c) => a.r - c.r)[0]!;
      if (d.r <= d.dm.upliftR) { tally.onStructure++; if (isCharged(d.dm)) tally.onCharged++; if (d.dm.relief <= 0.4) { tally.onHidden++; found.add(d.dm.id); } }
      else tally.falseHighs++;
    }
    tally.hiddenFound += [...found].filter((id) => hiddenOil.some((d) => d.id === id)).length;
  }
  excess.sort((a, b) => a - b);
  for (const v of Object.values(sweep)) v.hiddenChargedFound = (v.hiddenChargedFound as Set<string>).size;
  console.log("SWEEP", JSON.stringify(sweep));
  console.log("PROBE", JSON.stringify({ ...tally, excessFt: [excess[0], excess[Math.floor(excess.length / 2)], excess[excess.length - 1]] }));
});
