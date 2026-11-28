import { describe, expect, it } from "vitest";
import { risesOf, type Evidence, type PrintedMap } from "../../src/sim";

/**
 * M9a, geological intelligence: the case for a rise, from the company's evidence only. It sorts
 * what was seen from what the company makes of it and from what is not known; it reads open rock
 * apart from tight; it says when a hole did not test what it was meant to; it brackets where the
 * rock ends; it keeps what speaks against a reading; and it never says a rise is finished with.
 */
const PRINT = { hills: [{ id: "h1", name: "Big Hill", x: 10, y: 10, radius: 1, reliefFt: 12 }], wells: [] } as unknown as PrintedMap;
let n = 0;
const base = () => ({ id: `e${n++}`, t: n });
const account = (over: Record<string, unknown>): Evidence =>
  ({ ...base(), kind: "account", provenance: "observed", wellId: `w${n}`, name: `Hill No. ${n}`, surveyId: "s", x: 10, y: 10, result: "dry", deepestFt: 1200, rock: null, rockDry: false, saltFt: null, shows: [], gypsumFt: null, sheenFt: null, costCents: 100_000, proved: [], suggests: [], unknown: [], ...over }) as unknown as Evidence;
const reading = (lo: number, hi: number): Evidence => ({ ...base(), kind: "reading", provenance: "opinion", from: "geologist", surveyId: "s", x: 10, y: 10, verdict: "range", rockFt: [lo, hi] }) as unknown as Evidence;
const seep = (x: number, y: number): Evidence => ({ ...base(), kind: "surfaceSign", provenance: "observed", sign: "gasSeep", x, y, strength: "clear", surveyId: "s" }) as unknown as Evidence;
const rise = (ev: Evidence[]) => risesOf(ev, PRINT).find((r) => r.name === "Big Hill")!;
const all = (r: ReturnType<typeof rise>) => [...r.seen, ...r.read, ...r.open].join(" ");

describe("the case for a rise", () => {
  it("with no hole: seen, and not known; no reading is made up", () => {
    const r = rise([]);
    expect(r.status).toBe("untested");
    expect(r.seen.join(" ")).toMatch(/Big Hill is on the county map/);
    expect(r.read).toEqual([]);
    expect(r.open.join(" ")).toMatch(/no hole has been drilled on it/);
  });

  it("open rock under the crest, dry to the salt: it tells against oil on the rise, and says it is no proof", () => {
    const r = rise([account({ rock: { topFt: 800, withinFt: 10 }, saltFt: 950, rockDry: true, shows: [{ kind: "sulphur", ft: 820 }] })]);
    expect(r.status).toBe("crest");
    expect(r.crest?.rock).toBe("open");
    expect(r.read.join(" ")).toMatch(/open: .* sulphur water .* tells against oil anywhere on the rise, but it is one hole, and no proof: open rock is patchy/);
    expect(r.open.join(" ")).toMatch(/Whether the flanks hold oil, though the crest tells against it/);
  });

  it("two open, dry crest holes that agree say more than one, and still not everything", () => {
    const r = rise([account({ name: "Hill No. 1", rock: { topFt: 800, withinFt: 10 }, saltFt: 950, rockDry: true, shows: [{ kind: "sulphur", ft: 820 }] }), account({ name: "Hill No. 2", x: 10.3, rock: { topFt: 810, withinFt: 10 }, saltFt: 960, rockDry: true, shows: [{ kind: "sulphur", ft: 830 }] })]);
    expect(r.read.join(" ")).toMatch(/two holes have found only sulphur water in it \(the Hill No. 1, the Hill No. 2\)\. Holes that agree say more than one: .* though open rock is patchy/);
  });

  it("tight rock under the crest, dry to the salt: it tells nothing of the flanks", () => {
    const r = rise([account({ rock: { topFt: 800, withinFt: 10 }, saltFt: 950, rockDry: true })]);
    expect(r.crest?.rock).toBe("tight");
    expect(r.read.join(" ")).toMatch(/tight: .* tells nothing of the sands on the flanks/);
    expect(r.read.join(" ")).not.toMatch(/tells against/);
    expect(r.open.join(" ")).toMatch(/Where the rock ends/);
  });

  it("a hole that stopped above where the rock was looked for did not test it, and says why it stopped", () => {
    const r = rise([reading(700, 900), account({ deepestFt: 520, ending: "The Hill No. 9 is plugged and abandoned at 520 ft, where no hole could be made." })]);
    expect(r.status).toBe("partly");
    expect(r.holes[0]!.test).toBe("short");
    expect(r.read.join(" ")).toMatch(/stopped at 520 ft, in running sand that could not be got through, above where the rock was looked for \(700 to 900 ft\)\. It did not test the rock/);
    expect(r.open.join(" ")).toMatch(/What lies below 520 ft/);
  });

  it("a hole on the rock and one off it bracket where the rock ends: a reading, with the holes named, that may be wrong", () => {
    const r = rise([account({ name: "Hill No. 1", rock: { topFt: 800, withinFt: 10 }, saltFt: 950, rockDry: true }), account({ name: "Hill No. 2", x: 11.4, y: 10, deepestFt: 1400 })]);
    expect(r.edge?.on.name).toBe("Hill No. 1");
    expect(r.edge?.off.name).toBe("Hill No. 2");
    expect(r.read.join(" ")).toMatch(/The rock ends somewhere between the Hill No. 1, which met it, and the Hill No. 2, which went deeper without it\..* It may not be there at all\./);
  });

  it("keeps what speaks against a reading: a seep on a rise whose open crest was dry", () => {
    const r = rise([seep(10.3, 10.2), account({ rock: { topFt: 800, withinFt: 10 }, saltFt: 950, rockDry: true, shows: [{ kind: "sulphur", ft: 820 }] })]);
    expect(r.read.join(" ")).toMatch(/Against that: gas bubbling\. Signs and the crest hole do not agree; one of them misleads\./);
  });

  it("other operators' wells, from the news or their driller's account, are on the record as such", () => {
    const news = { ...base(), kind: "news", provenance: "hearsay", event: "dry", wellId: "r1", name: "the Gulf Coast Oil Co.'s No. 2", operator: "Gulf Coast Oil Co.", surveyId: "s", x: 10.5, y: 10, depthFt: 1300, bbl: null, text: "" } as unknown as Evidence;
    expect(rise([news]).seen.join(" ")).toMatch(/Gulf Coast Oil Co.'s No. 2, .* \(the news\): dry, 1,300 ft deep/);
    const log = { ...base(), kind: "wellRecord", provenance: "hearsay", wellId: "r1", x: 10.5, y: 10, owner: "Gulf Coast Oil Co.", year: 1891, depthFt: 1300, memory: 0.9, intervals: [{ topFt: 900, baseFt: 1000, call: "hard rock, sulphur water", lith: "rock", show: "sulphur" }, { topFt: 1000, baseFt: 1300, call: "rock salt", lith: "salt" }] } as unknown as Evidence;
    const r = rise([news, log]);
    expect(r.holes).toHaveLength(1);
    expect(r.holes[0]).toMatchObject({ from: "told", rock: "open", saltFt: 1000 });
    expect(r.seen.join(" ")).toMatch(/its driller's account/);
  });

  it("reads a show in a dry hole, wherever it came up, as pointing either way", () => {
    const r = rise([account({ name: "Hill No. 1", rock: { topFt: 520, withinFt: 10 }, saltFt: 630, rockDry: true, sheenFt: 607 })]);
    expect(r.seen.join(" ")).toMatch(/The Hill No. 1, on the crest \(our log\)/);
    expect(r.read.join(" ")).toMatch(/The Hill No. 1 brought up a rainbow of oil on the bailer water at 607 ft, though it found no oil: oil may lie not far off, .* or it was a stray film\./);
  });

  it("never says a rise is finished with, however much speaks against it", () => {
    const ev: Evidence[] = [account({ rock: { topFt: 800, withinFt: 10 }, saltFt: 950, rockDry: true, shows: [{ kind: "sulphur", ft: 820 }] })];
    for (let k = 0; k < 6; k++) ev.push(account({ x: 10 + Math.cos(k) * 0.9, y: 10 + Math.sin(k) * 0.9, rock: { topFt: 900, withinFt: 10 }, saltFt: 1100, rockDry: true, shows: [{ kind: "sulphur", ft: 920 }] }));
    const r = rise(ev);
    expect(r.open.length).toBeGreaterThan(0);
    expect(all(r)).not.toMatch(/exhausted|no oil (is|remains)|nothing (is )?left|barren|certain|probab|percent|%/i);
  });
});
