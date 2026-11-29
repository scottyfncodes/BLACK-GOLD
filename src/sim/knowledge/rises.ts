/**
 * The rises as the company has them: each rise it knows of (printed on the county map, walked
 * over, or only marked by signs), the holes about it, and its case in three parts: what has been
 * seen, what the company makes of it, and what is not known. Built only from evidence the company
 * holds and the printed map, never from truth. Imports no truth.
 *
 * It helps the owner form a view; it does not hand him one. Every reading names the holes and
 * signs it rests on, says it may be wrong, and keeps what speaks against it. It never says a rise
 * is finished with: a hole proves only what it went through.
 */
import { SURVEYS, insidePoly } from "../../content/geography/surveys";
import type { PrintedMap } from "../surface/print";
import type { AccountEvidence, BedLog, BedsEvidence, Evidence, NewsEvidence, ReadingEvidence, SignEvidence, WellRecordEvidence } from "./types";
import { readSpot } from "./reading";

/** Holes this far (km) from a rise's crest are counted as its own (the nearest rise takes a hole). */
export const RISE_HOLES_KM = 2.0;
/** Signs this far from a rise are its own. */
const RISE_SIGNS_KM = 1.6;
/** Past where the rock was met elsewhere on the rise, a hole with no rock is taken to be off it (ft). */
const OFF_ROCK_FT = 150;

export type HoleTest =
  /** Oil or gas came in. */
  | "found"
  /** Through the rock to the salt. */
  | "through"
  /** Into the rock, stopped before the salt. */
  | "inRock"
  /** No rock: stopped above where the rock was looked for. */
  | "short"
  /** No rock: went well past where the rock was looked for, or met elsewhere on the rise. */
  | "past"
  /** No rock, and nothing to say where it should have been. */
  | "noRock"
  /** Still drilling, or only heard of. */
  | "unknown";

export interface RiseHole {
  key: string;
  name: string;
  x: number;
  y: number;
  /** From the rise's crest (km). */
  km: number;
  /** The company's own log; a log told by its driller or owner (hearsay); or only the news of it. */
  from: "own" | "told" | "news";
  /** A settler's water well rather than a test for oil. */
  waterWell: boolean;
  result: "oil" | "gas" | "dry" | "water" | "drilling";
  deepestFt: number;
  rockFt: number | null;
  saltFt: number | null;
  /** The rock's character, where it was met: open (it gave sulphur water) or tight (dry and hard). */
  rock: "open" | "tight" | null;
  test: HoleTest;
  /** Why the hole ended, in a few words, where the company knows. */
  why: string | null;
  sheenFt: number | null;
  shows: { kind: "gas" | "oil" | "sulphur"; ft: number }[];
}

export interface Rise {
  id: string;
  name: string;
  x: number;
  y: number;
  reliefFt: number | null;
  /** Printed on the county map, noticed walking, marked only by signs, or (M9b) only by high beds in the logs. */
  from: "printed" | "walked" | "signs" | "beds";
  /** Logs near it where the geologist found the sand under the gravel standing high (M9b), and when he said so. */
  beds?: { highs: (BedLog & { lieFt: number })[]; t: number };
  surveyId: string | null;
  holes: RiseHole[];
  /** The hole that went through the rock under the crest, and what the rock was. */
  crest: { hole: RiseHole; rock: "open" | "tight" } | null;
  /** Two holes that bracket where the rock ends: one on it, one off it. */
  edge: { on: RiseHole; off: RiseHole } | null;
  status: "untested" | "partly" | "crest" | "oil";
  seen: string[];
  read: string[];
  open: string[];
}

const ft = (n: number) => Math.round(n).toLocaleString("en-US");
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const yards = (km: number) => `${Math.round((km * 1093.6) / 50) * 50} yards`;
const surveyAt = (x: number, y: number) => SURVEYS.find((s) => insidePoly(s.poly, x, y)) ?? null;
const SIGN_WORDS: Record<string, string> = { gasSeep: "gas bubbling", paraffinDirt: "waxy dirt", sourSpring: "a sour spring", mound: "a low rise" };

/** Why a hole ended, from the words its end was recorded in. */
function whyEnded(ending: string | undefined): string | null {
  if (!ending) return null;
  if (/no hole could be made/.test(ending)) return "in running sand that could not be got through";
  if (/save the company's money|keep its money|money is gone/i.test(ending)) return "for the money";
  if (/as deep as these tools/.test(ending)) return "at the depth these tools reach";
  if (/swag|collapse|fishing|crushed|parted/i.test(ending)) return "for trouble with the pipe or tools";
  return null;
}

function fromAccount(a: AccountEvidence): Omit<RiseHole, "km" | "test"> {
  const sulphur = a.shows.find((s) => s.kind === "sulphur");
  const open = !!a.rock && !!sulphur && sulphur.ft >= a.rock.topFt - a.rock.withinFt;
  return {
    key: a.wellId, name: a.name, x: a.x, y: a.y, from: "own", waterWell: false,
    result: a.result, deepestFt: a.deepestFt, rockFt: a.rock?.topFt ?? null, saltFt: a.saltFt,
    rock: a.rock ? (open ? "open" : a.saltFt !== null || a.deepestFt - a.rock.topFt >= 40 ? "tight" : null) : null,
    why: whyEnded(a.ending), sheenFt: a.sheenFt ?? null, shows: a.shows,
  };
}

function fromRecord(r: WellRecordEvidence, news: NewsEvidence | undefined): Omit<RiseHole, "km" | "test"> {
  const rock = r.intervals.find((iv) => iv.lith === "rock");
  const salt = r.intervals.find((iv) => iv.lith === "salt");
  const open = !!rock && r.intervals.some((iv) => iv.show === "sulphur" && iv.baseFt >= rock.topFt);
  const shows = r.intervals.filter((iv) => iv.show).map((iv) => ({ kind: iv.show!, ft: iv.topFt }));
  const oil = r.intervals.some((iv) => iv.show === "oil" && iv.baseFt >= r.depthFt - 20);
  return {
    key: r.wellId, name: news?.name ?? `${r.owner}'s well`, x: r.x, y: r.y, from: "told", waterWell: !news,
    result: news ? (news.event === "oil" ? "oil" : news.event === "gas" ? "gas" : "dry") : oil ? "oil" : "water",
    deepestFt: r.depthFt, rockFt: rock?.topFt ?? null, saltFt: salt?.topFt ?? null,
    rock: rock ? (open ? "open" : salt || r.depthFt - rock.topFt >= 40 ? "tight" : null) : null,
    why: null, sheenFt: null, shows,
  };
}

function fromNews(n: NewsEvidence): Omit<RiseHole, "km" | "test"> {
  return {
    key: n.wellId!, name: n.name ?? "another operator's well", x: n.x!, y: n.y!, from: "news", waterWell: false,
    result: n.event === "oil" ? "oil" : n.event === "gas" ? "gas" : n.event === "dry" ? "dry" : "drilling",
    deepestFt: n.depthFt ?? 0, rockFt: null, saltFt: null, rock: null, why: null, sheenFt: null, shows: [],
  };
}

/** Every rise the company knows of: printed hills, rises it has walked over, and signs with no rise near them. */
function knownRises(evidence: readonly Evidence[], print: PrintedMap): Omit<Rise, "holes" | "crest" | "edge" | "status" | "seen" | "read" | "open">[] {
  const out: Omit<Rise, "holes" | "crest" | "edge" | "status" | "seen" | "read" | "open">[] = print.hills.map((h) => ({ id: h.id, name: h.name, x: h.x, y: h.y, reliefFt: h.reliefFt, from: "printed" as const, surveyId: surveyAt(h.x, h.y)?.id ?? null }));
  const signs = evidence.filter((e): e is SignEvidence => e.kind === "surfaceSign");
  for (const m of signs.filter((s) => s.sign === "mound")) {
    if (out.some((r) => dist(r, m) < 0.6)) continue;
    const s = surveyAt(m.x, m.y);
    out.push({ id: `rise-${m.id}`, name: `the rise on the ${s?.name ?? "open"} survey`, x: m.x, y: m.y, reliefFt: m.reliefFt ?? null, from: "walked", surveyId: s?.id ?? null });
  }
  for (const g of signs.filter((s) => s.sign === "gasSeep" || s.sign === "paraffinDirt")) {
    if (out.some((r) => dist(r, g) < RISE_SIGNS_KM)) continue;
    const s = surveyAt(g.x, g.y);
    out.push({ id: `signs-${g.id}`, name: `the ${SIGN_WORDS[g.sign]} on the ${s?.name ?? "open"} survey`, x: g.x, y: g.y, reliefFt: null, from: "signs", surveyId: s?.id ?? null });
  }
  // The geologist's latest reading of the logs: each high joins a rise already known near it, or,
  // with any other highs near it, stands as a possible buried rise of its own (M9b).
  const reading = [...evidence].reverse().find((e): e is BedsEvidence => e.kind === "beds");
  if (reading) {
    const groups: (BedLog & { lieFt: number })[][] = [];
    for (const h of reading.highs) {
      const known = out.find((r) => dist(r, h) < RISE_SIGNS_KM);
      if (known) { known.beds = { highs: [...(known.beds?.highs ?? []), h], t: reading.t }; continue; }
      const g = groups.find((g) => g.some((o) => dist(o, h) < RISE_SIGNS_KM));
      if (g) g.push(h); else groups.push([h]);
    }
    for (const g of groups) {
      // Where the sand stands highest counts most: the rise, if there is one, is likelier that way.
      const w = g.map((h) => Math.max(1, h.lieFt - h.sandFt)), sw = w.reduce((a, b) => a + b, 0);
      const x = g.reduce((a, h, i) => a + h.x * w[i]!, 0) / sw, y = g.reduce((a, h, i) => a + h.y * w[i]!, 0) / sw;
      const top = [...g].sort((a, b) => (a.sandFt - a.lieFt) - (b.sandFt - b.lieFt))[0]!;
      const s = surveyAt(x, y);
      out.push({ id: `beds-${top.wellId}`, name: `the high sand near ${top.name}`, x, y, reliefFt: null, from: "beds", surveyId: s?.id ?? null, beds: { highs: g, t: reading.t } });
    }
  }
  return out;
}

/** What each hole tested, judged against what was looked for at the rise, and the rock met on it elsewhere. */
function testOf(h: Omit<RiseHole, "km" | "test">, lookedFor: [number, number | null] | null, rockElsewhereFt: number | null): HoleTest {
  if (h.result === "oil" || h.result === "gas") return "found";
  if (h.result === "drilling") return "unknown";
  if (h.from === "news") return h.deepestFt > 0 && rockElsewhereFt !== null && h.deepestFt > rockElsewhereFt + OFF_ROCK_FT ? "past" : "unknown";
  if (h.rockFt !== null) return h.saltFt !== null ? "through" : "inRock";
  if (rockElsewhereFt !== null && h.deepestFt > rockElsewhereFt + OFF_ROCK_FT) return "past";
  if (lookedFor) {
    if (h.deepestFt < lookedFor[0]) return "short";
    if (lookedFor[1] !== null && h.deepestFt > lookedFor[1] + OFF_ROCK_FT) return "past";
  }
  return "noRock";
}

/** The rises the company knows of, each with its holes and its case. */
export function risesOf(evidence: readonly Evidence[], print: PrintedMap): Rise[] {
  const rises = knownRises(evidence, print);
  const news = evidence.filter((e): e is NewsEvidence => e.kind === "news" && e.wellId !== null && e.x !== null && e.event !== "shipments" && e.event !== "line");
  const lastNews = new Map<string, NewsEvidence>();
  for (const n of news) lastNews.set(n.wellId!, n);
  const records = evidence.filter((e): e is WellRecordEvidence => e.kind === "wellRecord");
  const told = new Set(records.map((r) => r.wellId));
  const raw: Omit<RiseHole, "km" | "test">[] = [
    ...evidence.filter((e): e is AccountEvidence => e.kind === "account").map(fromAccount),
    ...records.map((r) => fromRecord(r, lastNews.get(r.wellId))),
    ...[...lastNews.values()].filter((n) => !told.has(n.wellId!)).map(fromNews),
  ];
  // Each hole belongs to the nearest rise, if one is near enough.
  const byRise = new Map<string, Omit<RiseHole, "km" | "test">[]>();
  for (const h of raw) {
    const r = rises.map((r) => ({ r, d: dist(r, h) })).sort((a, b) => a.d - b.d)[0];
    if (!r || r.d > RISE_HOLES_KM) continue;
    byRise.set(r.r.id, [...(byRise.get(r.r.id) ?? []), h]);
  }
  const walks = evidence.filter((e) => e.kind === "walked");
  const signs = evidence.filter((e): e is SignEvidence => e.kind === "surfaceSign" && e.sign !== "mound");
  const readings = evidence.filter((e): e is ReadingEvidence => e.kind === "reading");
  return rises.map((r) => {
    const lookedFor = readSpot(evidence, r.x, r.y).expect?.rockFt ?? null;
    const raws = byRise.get(r.id) ?? [];
    const rockElsewhere = raws.filter((h) => h.rockFt !== null).map((h) => h.rockFt!).sort((a, b) => b - a)[0] ?? null;
    const holes: RiseHole[] = raws.map((h) => ({ ...h, km: dist(r, h), test: testOf(h, lookedFor, rockElsewhere) })).sort((a, b) => a.km - b.km);
    const tests = holes.filter((h) => !h.waterWell);
    const crestHole = holes.filter((h) => h.test === "through" && h.rock && h.result === "dry").sort((a, b) => a.km - b.km)[0];
    const crest = crestHole ? { hole: crestHole, rock: crestHole.rock! } : null;
    const on = holes.filter((h) => h.rockFt !== null || h.saltFt !== null);
    const off = holes.filter((h) => h.test === "past");
    let edge: Rise["edge"] = null;
    for (const a of on) for (const b of off) if (!edge || dist(a, b) < dist(edge.on, edge.off)) edge = { on: a, off: b };
    const status: Rise["status"] = holes.some((h) => h.result === "oil") ? "oil" : crest ? "crest" : tests.length ? "partly" : "untested";
    const nearSigns = signs.filter((s) => dist(s, r) < RISE_SIGNS_KM);
    const timesWalked = r.surveyId ? walks.filter((w) => (w as { surveyId: string }).surveyId === r.surveyId).length : 0;
    const geologist = readings.filter((g) => dist(g, r) < 1.2).sort((a, b) => b.t - a.t)[0];
    return { ...r, holes, crest, edge, status, ...caseOf(r, holes, crest, edge, nearSigns, timesWalked, geologist, lookedFor) };
  });
}

function holeWords(h: RiseHole): string {
  const by = h.from === "own" ? "our log" : h.from === "told" ? (h.waterWell ? "the owner's memory" : "its driller's account") : "the news";
  const end = h.result === "oil" ? `oil at ${ft(h.deepestFt)} ft` : h.result === "gas" ? `gas at ${ft(h.deepestFt)} ft` : h.result === "drilling" ? "drilling" : `${h.waterWell ? "a water well" : "dry"}, ${ft(h.deepestFt)} ft deep`;
  const parts = [end];
  if (h.rockFt !== null) parts.push(`${h.rock === "open" ? "open rock, with sulphur water," : h.rock === "tight" ? "hard, dry rock" : "rock"} from ${ft(h.rockFt)} ft`);
  if (h.saltFt !== null) parts.push(`salt at ${ft(h.saltFt)} ft`);
  const shows = h.shows.filter((s) => s.kind !== "sulphur").map((s) => `${s.kind} at ${ft(s.ft)} ft`);
  if (shows.length) parts.push(`shows of ${shows.join(", ")}`);
  if (h.sheenFt !== null && h.result === "dry") parts.push(`a rainbow of oil at ${ft(h.sheenFt)} ft`);
  if (h.why) parts.push(`ended ${h.why}`);
  return `The ${h.name}, ${h.km < 0.1 ? "on the crest" : `${yards(h.km)} from the crest`} (${by}): ${parts.join("; ")}.`;
}

function caseOf(r: Omit<Rise, "holes" | "crest" | "edge" | "status" | "seen" | "read" | "open">, holes: RiseHole[], crest: Rise["crest"], edge: Rise["edge"], signs: SignEvidence[], timesWalked: number, geologist: ReadingEvidence | undefined, lookedFor: [number, number | null] | null): Pick<Rise, "seen" | "read" | "open"> {
  const seen: string[] = [], read: string[] = [], open: string[] = [];
  const tests = holes.filter((h) => !h.waterWell);
  // What has been seen: the rise itself, its signs, and every hole about it as it was logged or told.
  seen.push(r.from === "printed" ? `${cap(r.name)} is on the county map, a rise of about ${r.reliefFt} ft.` : r.from === "walked" ? `A low rise${r.reliefFt ? ` of about ${r.reliefFt} ft` : ""}, noticed walking the ground; it is not on the county map.` : r.from === "beds" ? "Nothing to the eye, and nothing on the county map: only the logs." : `Signs with no rise near them: nothing on the county map.`);
  for (const h of r.beds?.highs ?? []) seen.push(`In ${h.name} (${h.from === "own" ? "our log" : "as it was told"}) the sand under the gravel came at ${ft(h.sandFt)} ft, where the geologist's lie of the other logs puts it near ${ft(h.lieFt)} ft.`);
  for (const s of signs) seen.push(`${cap(SIGN_WORDS[s.sign]!)} (${s.strength}), ${yards(dist(s, r))} from the crest.`);
  for (const h of holes) seen.push(holeWords(h));
  if (r.surveyId && timesWalked > 0) seen.push(`Its survey has been walked ${timesWalked === 1 ? "once" : timesWalked === 2 ? "twice" : `${timesWalked} times`}.`);

  // What the company makes of it: each reading names what it rests on, and none is proof.
  const openDry = holes.filter((h) => h.test === "through" && h.rock === "open" && h.result === "dry");
  if (crest?.rock === "open" && openDry.length < 2) read.push(`The rock under the crest is open: the ${crest.hole.name} found sulphur water standing in it and no oil. Oil that came to this rise would likely have gathered in rock like that. That tells against oil anywhere on the rise, but it is one hole, and no proof: open rock is patchy, and water may stand in one part of it and oil in another.`);
  if (crest?.rock === "open" && openDry.length >= 2) read.push(`The rock under the crest is open, and ${openDry.length === 2 ? "two holes" : `${openDry.length} holes`} have found only sulphur water in it (${openDry.map((h) => `the ${h.name}`).join(", ")}). Holes that agree say more than one: this tells more strongly against oil on the rise, though open rock is patchy and they may all have struck water in it.`);
  if (crest?.rock === "tight") read.push(`The rock under the crest is tight: the ${crest.hole.name} found it hard and dry, without water, down to the salt. Rock like that holds nothing either way, so it tells nothing of the sands on the flanks, where oil may lie against the salt.`);
  for (const h of tests) {
    if (h.test === "short" && lookedFor) read.push(`The ${h.name} stopped at ${ft(h.deepestFt)} ft${h.why ? `, ${h.why}` : ""}, above where the rock was looked for (${lookedFor[1] === null ? `deeper than ${ft(lookedFor[0])} ft` : `${ft(lookedFor[0])} to ${ft(lookedFor[1])} ft`}). It did not test the rock, or anything below it.`);
    if (h.test === "inRock") read.push(`The ${h.name} stopped ${ft(h.deepestFt - h.rockFt!)} ft into the rock${h.why ? `, ${h.why}` : ""}: the rock below ${ft(h.deepestFt)} ft is not tested there.`);
    if (h.test === "past" && h.from !== "news") read.push(`The ${h.name} went to ${ft(h.deepestFt)} ft, ${h.km < 0.1 ? "on the crest" : `${yards(h.km)} from the crest`}, without meeting rock: it was off the rock, or the rock lies deeper there than was thought.`);
    if (h.test === "noRock" && h.from === "own") read.push(`The ${h.name} met no rock to ${ft(h.deepestFt)} ft${h.why ? `, and ended ${h.why}` : ""}: nothing yet says where the rock lies under ${r.name}, or whether it is there.`);
  }
  if (edge) read.push(`The rock ends somewhere between the ${edge.on.name}, which met it, and the ${edge.off.name}, which went deeper without it. If oil lies in sands against the salt on this rise, it would be beyond the rock's edge: between those two holes, and round the rise at about that distance from the crest. It may not be there at all.`);
  // Shows in dry holes: something has moved through the ground there, or it misleads. Read, not weighed away.
  const showing = tests.filter((h) => h.result === "dry" && (h.shows.some((s) => s.kind === "oil" || s.kind === "gas") || h.sheenFt !== null));
  for (const h of showing) {
    const what = h.shows.some((s) => s.kind === "oil") ? "a show of oil" : h.shows.some((s) => s.kind === "gas") ? "a show of gas" : `a rainbow of oil on the bailer water at ${ft(h.sheenFt!)} ft`;
    read.push(h.test === "past" ? `Off the rock, the ${h.name} brought up ${what}: oil has moved through the sands there, or it was a stray film.` : `The ${h.name} brought up ${what}, though it found no oil: oil may lie not far off, in the rock or the sands beside it, or it was a stray film.`);
  }
  const flankShow = showing[0];
  // What speaks the other way: kept, not weighed away.
  if (crest?.rock === "open") {
    const against = [...signs.filter((s) => s.sign === "gasSeep" || s.sign === "paraffinDirt").map((s) => SIGN_WORDS[s.sign]), ...(flankShow ? [`what the ${flankShow.name} brought up`] : []), ...holes.filter((h) => h.result === "oil" && h !== crest.hole).map((h) => `oil in the ${h.name}`)];
    if (against.length) read.push(`Against that: ${against.join(", ")}. Signs and the crest hole do not agree; one of them misleads.`);
  }
  // High beds: a reading of a reading. Kept with what else they may mean.
  const highs = r.beds?.highs ?? [];
  if (highs.length) {
    const told = highs.some((h) => h.from === "told");
    const why = `${told ? "or a log is out (a man's memory of a well dug years ago can be fifty feet wrong)" : "or the bailer's interval misled"}, or the sand was simply laid down higher there`;
    read.push(r.from === "beds"
      ? `The sand stands high ${highs.length > 1 ? `in ${highs.length} logs near here` : `in ${highs[0]!.name}`}. Something may have lifted the beds, as a buried rise lifts them over its whole breadth; ${why}. If a rise is buried here, its crest may lie a mile or more from ${highs.length > 1 ? "these wells" : "the well"}, and the logs do not say which way.`
      : `The geologist finds the sand standing high near this rise too (${highs.map((h) => h.name).join(", ")}): the beds may be lifted over it, ${why}.`);
  }
  const oil = holes.filter((h) => h.result === "oil");
  if (oil.length) read.push(`There is oil on this rise (${oil.map((h) => `the ${h.name}`).join(", ")}). Where else on it, only holes will show.`);
  if (geologist?.verdict === "range" && geologist.rockFt && !holes.some((h) => h.rockFt !== null)) read.push(`The geologist put the rock at ${ft(geologist.rockFt[0])} to ${ft(geologist.rockFt[1] ?? geologist.rockFt[0])} ft, from the lie of the land: a guess, not a log.`);

  // What is not known.
  if (!tests.length) open.push("Whether there is rock under it at all, and at what depth: no hole has been drilled on it.");
  else if (!holes.some((h) => h.rockFt !== null)) open.push("Where the rock lies under it, or whether it is there: no hole has met it.");
  if (crest && !edge) open.push("Where the rock ends, and what the sands hold against the salt beyond it: no hole has shown.");
  if (!crest && holes.some((h) => h.rockFt !== null) && !oil.length) open.push("What the rock holds under the crest: no hole has gone through it to the salt.");
  for (const h of tests.filter((h) => h.test === "short" || h.test === "inRock")) open.push(`What lies below ${ft(h.deepestFt)} ft at the ${h.name}.`);
  if (crest?.rock === "open" && !oil.length) open.push("Whether the flanks hold oil, though the crest tells against it.");
  if (r.from === "walked" && !tests.length) open.push("How large the rise is: only the walking has shown it.");
  if (r.from === "beds" && !tests.length) open.push(highs.length > 1 ? "Whether anything is buried here at all, and where its crest would be." : "Whether anything is buried here at all, and which way from the well its crest would lie: one log cannot say.");
  if (!open.length) open.push("What the rest of the rise holds: a hole proves only the ground it went through.");
  return { seen, read, open };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The rise a spot belongs to, if any: the nearest known rise within reach of its holes. */
export function riseNear(rises: readonly Rise[], x: number, y: number): Rise | null {
  const r = rises.map((r) => ({ r, d: Math.hypot(r.x - x, r.y - y) })).sort((a, b) => a.d - b.d)[0];
  return r && r.d <= RISE_HOLES_KM ? r.r : null;
}
