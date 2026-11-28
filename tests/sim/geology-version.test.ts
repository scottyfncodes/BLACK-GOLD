import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_START, GEOLOGY_VERSION, gameEngine, printedMap, useGeologyVersion } from "../../src/sim";
import { createSave, decodeSave, encodeSave, SaveError } from "../../src/app/save/format";
import { CAP_WATER, generateGeology, isCharged, rockAt } from "../../src/sim/geology/truth/model";

/**
 * M9a.1: the ground is versioned per world. New campaigns get version 2 (open caprock is patchy:
 * on a charged dome some of it stands full of sulphur water); a saved campaign keeps the ground it
 * was made with, and a version this build does not know is refused.
 */
const seeds = () => { const out: string[] = []; for (let i = 0; out.length < 60 && i < 200; i++) { const s = (0xa0000 + i * 7919).toString(16).padStart(16, "0"); if (printedMap(s as never).hills[0]) out.push(s); } return out; };

/** Over the salt of charged, open-caprock domes, at the top of the caprock: oil and water, by version. */
function capTop(seed: string, version: number) {
  useGeologyVersion(seed as never, version);
  const t = generateGeology(seed as never);
  let oil = 0, water = 0;
  for (const d of t.domes) {
    if (!isCharged(d) || !d.cavernous || d.charge.gasProne) continue;
    for (let k = 0; k < 20; k++) {
      const a = k * 2.4, r = d.saltR * Math.sqrt((k + 0.5) / 20);
      const f = rockAt(t, d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, d.crest + 0.5).fluid;
      if (f === "oil") oil++; else if (f === "sulphurWater") water++;
    }
  }
  return { oil, water };
}

describe("the ground's version", () => {
  it("new worlds are made with this build's geology, version 2", () => {
    expect(GEOLOGY_VERSION).toBe(2);
    const w = gameEngine.createWorld(seeds()[0] as never, CAMPAIGN_START);
    expect((w.systems.geology as { version: number }).version).toBe(2);
    expect(generateGeology(w.seed).version).toBe(2);
  });

  it("version 2: open caprock on a charged dome is patchy, about one part in eight water; version 1 is not", () => {
    let v1 = { oil: 0, water: 0 }, v2 = { oil: 0, water: 0 };
    for (const s of seeds()) {
      const a = capTop(s, 1), b = capTop(s, 2);
      v1 = { oil: v1.oil + a.oil, water: v1.water + a.water };
      v2 = { oil: v2.oil + b.oil, water: v2.water + b.water };
    }
    expect(v1.water).toBe(0);
    const share = v2.water / (v2.oil + v2.water);
    expect(CAP_WATER).toBe(0.25);
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.25);
    // Nothing is added: every spot that holds oil in version 2 held it in version 1.
    expect(v2.oil + v2.water).toBe(v1.oil);
  });

  it("a saved campaign keeps the ground it was made with", () => {
    const seed = seeds()[1]!;
    const w = gameEngine.createWorld(seed as never, CAMPAIGN_START);
    (w.systems.geology as { version: number }).version = 1;
    const text = encodeSave(createSave(w, "test", "1890-01-01T00:00:00Z"));
    useGeologyVersion(seed as never, 2);
    decodeSave(text, gameEngine);
    expect(generateGeology(seed as never).version).toBe(1);
  });

  it("refuses a ground this build does not know", () => {
    const w = gameEngine.createWorld(seeds()[2] as never, CAMPAIGN_START);
    (w.systems.geology as { version: number }).version = 99;
    expect(() => decodeSave(encodeSave(createSave(w, "test", "1890-01-01T00:00:00Z")), gameEngine)).toThrow(SaveError);
  });

  it("old saves from before versioning load with the first ground", () => {
    const text = readFileSync(new URL("../fixtures/save-v3.json", import.meta.url), "utf8");
    const out = decodeSave(text, gameEngine);
    expect(generateGeology(out.world.seed).version).toBe(1);
  });
});
