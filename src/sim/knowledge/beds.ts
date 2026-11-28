/**
 * The lie of the beds (M9b): a consulting geologist's reading of the company's logs. Every log
 * that went through the gravel into the first water sand below it gives a depth to that sand. He
 * works out how the sand lies across the country (a gentle tilt, fitted through the logs), and
 * names the logs where it stands well above that lie. Built from the company's evidence only
 * (lint-sealed from truth): the depths are the bailer's or a man's memory, the lie is his fit,
 * and a high is a question, not an answer. Imports no truth.
 */
import type { AccountEvidence, BedLog, Evidence, ReportedInterval, WellRecordEvidence } from "./types";

/**
 * He calls a log high when the sand stands this far (ft) above his lie. Chosen from the settlers' logs of
 * 120 worlds (tools/analysis/m9b-probe.harness.ts): at 50 ft about one high in twenty stands on no
 * structure at all; at 30 ft one in ten; at 80 ft, it misses most of what a buried rise lifts.
 */
export const HIGH_FT = 50;
/** He will not judge the lie from fewer logs than this. */
export const MIN_LOGS = 5;
const KM_PER_MILE = 1.609;

/** Depth to the first sand under the gravel, in a told log. */
export function sandUnderGravel(intervals: readonly Pick<ReportedInterval, "lith" | "topFt">[]): number | null {
  const g = intervals.findIndex((iv) => iv.lith === "gravel");
  if (g < 0) return null;
  const s = intervals.slice(g + 1).find((iv) => iv.lith === "sand");
  return s ? s.topFt : null;
}

/** Every log the company holds that reached the sand: its own holes' accounts and the logs it has been told. */
export function bedLogs(evidence: readonly Evidence[]): BedLog[] {
  const out: BedLog[] = [];
  for (const e of evidence) {
    if (e.kind === "account" && typeof (e as AccountEvidence).sandFt === "number") out.push({ wellId: e.wellId, name: `the ${e.name}`, x: e.x, y: e.y, sandFt: e.sandFt!, from: "own" });
    if (e.kind === "wellRecord") {
      const ft = sandUnderGravel((e as WellRecordEvidence).intervals);
      if (ft !== null) out.push({ wellId: e.wellId, name: `${e.owner}'s well`, x: e.x, y: e.y, sandFt: ft, from: "told" });
    }
  }
  return out;
}

/** Least squares: depth = a + b·x + c·y. Null if the logs do not fix a plane. */
function fit(logs: readonly BedLog[]): [number, number, number] | null {
  let n = 0, sx = 0, sy = 0, sz = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0;
  for (const l of logs) { n++; sx += l.x; sy += l.y; sz += l.sandFt; sxx += l.x * l.x; syy += l.y * l.y; sxy += l.x * l.y; sxz += l.x * l.sandFt; syz += l.y * l.sandFt; }
  const m = [[n, sx, sy], [sx, sxx, sxy], [sy, sxy, syy]], v = [sz, sxz, syz];
  const det = (a: number[][]) => a[0]![0]! * (a[1]![1]! * a[2]![2]! - a[1]![2]! * a[2]![1]!) - a[0]![1]! * (a[1]![0]! * a[2]![2]! - a[1]![2]! * a[2]![0]!) + a[0]![2]! * (a[1]![0]! * a[2]![1]! - a[1]![1]! * a[2]![0]!);
  const d = det(m);
  if (Math.abs(d) < 1e-6) return null;
  const col = (k: number) => m.map((row, i) => row.map((c, j) => (j === k ? v[i]! : c)));
  return [det(col(0)) / d, det(col(1)) / d, det(col(2)) / d];
}

const ft = (n: number) => Math.round(n).toLocaleString("en-US");

/** In words: which way the sand dips and how steeply. */
function lieWords(b: number, c: number): string {
  const perMile = Math.hypot(b, c) * KM_PER_MILE;
  if (perMile < 3) return "lies nearly flat";
  const a = Math.atan2(c, b);
  const dirs = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  const dir = dirs[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]!;
  return `dips about ${Math.round(perMile / 5) * 5 || Math.round(perMile)} ft a mile to the ${dir}`;
}

/**
 * The geologist's reading: the lie he fits (setting aside, as he goes, the logs that stand far
 * above it, so a few highs do not tilt it), and the highs. Null when there are too few logs.
 */
export function readBeds(evidence: readonly Evidence[], highFt = HIGH_FT): { logs: number; lie: string | null; highs: (BedLog & { lieFt: number })[] } {
  const logs = bedLogs(evidence);
  if (logs.length < MIN_LOGS) return { logs: logs.length, lie: null, highs: [] };
  let use = [...logs];
  let plane = fit(use);
  for (let pass = 0; pass < 3 && plane; pass++) {
    const p = plane;
    const keep = logs.filter((l) => l.sandFt - (p[0] + p[1] * l.x + p[2] * l.y) > -highFt);
    if (keep.length < MIN_LOGS || keep.length === use.length) break;
    use = keep;
    plane = fit(use) ?? plane;
  }
  if (!plane) return { logs: logs.length, lie: null, highs: [] };
  const [a, b, c] = plane;
  const highs = logs.map((l) => ({ ...l, lieFt: Math.round(a + b * l.x + c * l.y) })).filter((l) => l.sandFt <= l.lieFt - highFt).sort((p, q) => (p.sandFt - p.lieFt) - (q.sandFt - q.lieFt));
  return { logs: logs.length, lie: `The sand ${lieWords(b, c)}`, highs };
}

/** The geologist's report, in his words: what he read, what stands high, and what else it may be. */
export function bedsText(r: ReturnType<typeof readBeds>): string {
  if (!r.lie) return `He could read the sand under the gravel in only ${r.logs} log${r.logs === 1 ? "" : "s"}: too few to judge how it lies across the country. More logs, and he will try again.`;
  const head = `From ${r.logs} logs: ${r.lie.charAt(0).toLowerCase() + r.lie.slice(1)}.`;
  if (!r.highs.length) return `${head} No log stands well above that lie. That is no proof there is nothing buried: the logs are few, and far apart.`;
  const list = r.highs.map((h) => `in ${h.name} the sand came at ${ft(h.sandFt)} ft, where the lie puts it near ${ft(h.lieFt)} ft`).join("; ");
  return `${head} It stands high ${r.highs.length === 1 ? "in one log" : `in ${r.highs.length} logs`}: ${list}. Something may have lifted the beds there, as a buried rise does over its whole breadth; or the log is out, or the sand was laid down higher there. Only a hole will say.`;
}
