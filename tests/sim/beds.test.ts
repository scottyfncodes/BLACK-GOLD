import { describe, expect, it } from "vitest";
import { bedLogs, HIGH_FT, readBeds, risesOf, sandUnderGravel, type Evidence, type PrintedMap } from "../../src/sim";
import { bedsText } from "../../src/sim/knowledge/beds";

/**
 * M9b, the lie of the beds: the geologist reads the depth to the first water sand under the gravel
 * in every log the company holds, fits how it lies across the country, and names the logs where it
 * stands well above that lie. Built from evidence only; a high is a question, never an answer.
 */
let n = 0;
const base = () => ({ id: `e${n++}`, t: n });
/** A settler's log: clay, then gravel, then the sand at `sand` ft. */
const told = (x: number, y: number, sand: number, owner = `Owner${n}`): Evidence =>
  ({ ...base(), kind: "wellRecord", provenance: "hearsay", wellId: `w${n}`, x, y, owner, year: 1880, depthFt: sand + 60, memory: 0.8, intervals: [{ topFt: 0, baseFt: 40, call: "yellow clay", lith: "clay" }, { topFt: 40, baseFt: sand, call: "sand and gravel", lith: "gravel" }, { topFt: sand, baseFt: sand + 60, call: "sand, water", lith: "sand" }] }) as unknown as Evidence;
/** The lie of the country: 300 ft, deepening 4 ft a km south and 2 east. */
const lie = (x: number, y: number) => 300 + 4 * y + 2 * x;
const country = () => [[2, 3], [8, 4], [14, 2], [5, 12], [12, 11], [18, 9], [3, 18], [16, 17]].map(([x, y]) => told(x!, y!, lie(x!, y!)));

describe("the lie of the beds", () => {
  it("reads the sand under the gravel in told logs and the company's own accounts", () => {
    expect(sandUnderGravel([{ lith: "clay", topFt: 0 }, { lith: "gravel", topFt: 40 }, { lith: "sand", topFt: 310 }])).toBe(310);
    expect(sandUnderGravel([{ lith: "clay", topFt: 0 }, { lith: "sand", topFt: 40 }])).toBeNull();
    const own = { ...base(), kind: "account", wellId: "o1", name: "Hill No. 1", x: 1, y: 1, sandFt: 280 } as unknown as Evidence;
    expect(bedLogs([own, ...country()]).map((l) => l.from)).toEqual(["own", ...Array(8).fill("told")]);
  });

  it("with too few logs, he will not judge the lie, and says so", () => {
    const r = readBeds(country().slice(0, 3));
    expect(r.lie).toBeNull();
    expect(bedsText(r)).toMatch(/too few to judge/);
  });

  it("fits the lie, in words, and finds no high where the sand lies as it should", () => {
    const r = readBeds(country());
    expect(r.lie).toMatch(/^The sand dips about \d+ ft a mile to the (south|south-east)/);
    expect(r.highs).toEqual([]);
    expect(bedsText(r)).toMatch(/No log stands well above that lie\. That is no proof there is nothing buried/);
  });

  it("names a log where the sand stands well above the lie, with what else it may be; a few highs do not tilt the lie", () => {
    const ev = [...country(), told(10, 8, lie(10, 8) - 110, "Gilbert"), told(10.8, 8.4, lie(10.8, 8.4) - 70, "Hebert")];
    const r = readBeds(ev);
    expect(r.highs.map((h) => h.name)).toEqual(["Gilbert's well", "Hebert's well"]);
    expect(Math.abs(r.highs[0]!.lieFt - lie(10, 8))).toBeLessThan(15);
    expect(bedsText(r)).toMatch(/in Gilbert's well the sand came at [\d,]+ ft, where the lie puts it near [\d,]+.*Something may have lifted the beds there.*or the log is out, or the sand was laid down higher there\. Only a hole will say\./);
    // A small difference is no high: within what a memory or the laying-down of the sand gives.
    expect(readBeds([...country(), told(10, 8, lie(10, 8) - (HIGH_FT - 15))]).highs).toEqual([]);
  });

  it("highs become a possible buried rise near the wells, named for them, with no marker and no promise", () => {
    const reading = { ...base(), kind: "beds", provenance: "opinion", from: "geologist", logs: 10, lie: "The sand dips", highs: [
      { wellId: "g", name: "Gilbert's well", x: 10, y: 8, sandFt: 250, lieFt: 360, from: "told" },
      { wellId: "h", name: "Hebert's well", x: 10.8, y: 8.4, sandFt: 300, lieFt: 372, from: "told" },
    ], text: "" } as unknown as Evidence;
    const rises = risesOf([reading], { hills: [], wells: [] } as unknown as PrintedMap);
    expect(rises).toHaveLength(1);
    const r = rises[0]!;
    expect(r).toMatchObject({ from: "beds", name: "the high sand near Gilbert's well", status: "untested" });
    // Weighted toward where the sand stands highest, between the two wells.
    expect(r.x).toBeGreaterThan(10);
    expect(r.x).toBeLessThan(10.4);
    expect(r.seen.join(" ")).toMatch(/Nothing to the eye, and nothing on the county map: only the logs\./);
    expect(r.seen.join(" ")).toMatch(/In Gilbert's well \(as it was told\) the sand under the gravel came at 250 ft, where the geologist's lie of the other logs puts it near 360 ft\./);
    expect(r.read.join(" ")).toMatch(/Something may have lifted the beds.*a man's memory of a well dug years ago can be fifty feet wrong.*laid down higher there.*its crest may lie a mile or more from these wells, and the logs do not say which way\./);
    expect(r.open.join(" ")).toMatch(/Whether anything is buried here at all/);
    expect([...r.seen, ...r.read, ...r.open].join(" ")).not.toMatch(/%|probab|certain|exhausted/i);
  });

  it("a high near a known rise joins that rise's case instead of making another", () => {
    const reading = { ...base(), kind: "beds", provenance: "opinion", from: "geologist", logs: 10, lie: "x", highs: [{ wellId: "g", name: "Gilbert's well", x: 10.5, y: 10, sandFt: 250, lieFt: 360, from: "told" }], text: "" } as unknown as Evidence;
    const print = { hills: [{ id: "h1", name: "Big Hill", x: 10, y: 10, radius: 1, reliefFt: 12 }], wells: [] } as unknown as PrintedMap;
    const rises = risesOf([reading], print);
    expect(rises).toHaveLength(1);
    expect(rises[0]!.read.join(" ")).toMatch(/The geologist finds the sand standing high near this rise too \(Gilbert's well\)/);
  });
});
