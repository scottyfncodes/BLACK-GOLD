/**
 * The road to first oil: the stages every new company walks (scout the ground, read it, lease it,
 * stake a well, drill, bring the oil in), where the company stands on it, and what the map
 * should point at for that stage. Find the Fun step 3 added "Read": a geologist's reading of
 * ground where the party saw signs, before the money goes into a lease and a derrick. Built from what the player can see (the printed map, the
 * company's leases, wells and evidence), never from the ground's hidden truth.
 */
import { SURVEYS, centroid, insidePoly } from "../content/geography/surveys";
import { activeLease, rivalHolder, type KnowledgeView, type OperationsView, type PrintedMap } from "../sim";
import type { GuideTarget } from "../render/plate/guide";

export type { GuideTarget };

export type Station = "scout" | "read" | "lease" | "stake" | "drill" | "oil";

export const STATIONS: readonly { id: Station; name: string }[] = [
  { id: "scout", name: "Scout" },
  { id: "read", name: "Read" },
  { id: "lease", name: "Lease" },
  { id: "stake", name: "Stake" },
  { id: "drill", name: "Drill" },
  { id: "oil", name: "Oil" },
];

type Ops = Pick<OperationsView, "outcome" | "well" | "leases" | "production" | "hire">;
type Known = Pick<KnowledgeView, "evidence">;

const going = (status: string) => status === "rigging" || status === "drilling" || status === "stuck";

/** Where the company stands on the road, or null once first oil is in (or the company is finished). */
export function roadStation(ops: Ops, knowledge: Known, now: number): Station | null {
  if (ops.outcome.ended || ops.outcome.firstOilAt !== null) return null;
  const w = ops.well;
  if (w?.status === "gusher" && w.outcome?.startsWith("OIL") && !ops.production.producers.some((p) => p.wellId === w.id)) return "oil";
  if ((w && going(w.status)) || ops.hire?.waiting) return "drill";
  if (ops.leases.leases.some((l) => l.status === "active" && l.expiresAt > now)) return "stake";
  const signs = signSurveys(knowledge);
  if (signs.size) return [...signs].some((id) => readHere(knowledge, id)) ? "lease" : "read";
  return "scout";
}

/** Surveys where the company's own party saw what oil gives away: gas, sour water, waxy dirt. */
export function signSurveys(knowledge: Known): Set<string> {
  return new Set(knowledge.evidence.flatMap((e) => (e.kind === "surfaceSign" && e.sign !== "mound" && e.surveyId ? [e.surveyId] : [])));
}

/** A geologist has read this survey's ground: the reading names a depth, or says he sees none. */
export function readHere(knowledge: Known, surveyId: string): boolean {
  return knowledge.evidence.some((e) => e.kind === "reading" && e.surveyId === surveyId);
}

const surveyTarget = (id: string): GuideTarget | null => {
  const s = SURVEYS.find((x) => x.id === id);
  if (!s) return null;
  const [x, y] = centroid(s.poly);
  return { id: `survey:${s.id}`, label: s.name, x, y, r: 0, poly: s.poly };
};

/**
 * What to point at:
 * - scout: the printed hills (public: anyone's map shows them), where a new man starts looking;
 * - lease: the surveys where the company's own party saw gas or sour water, and nobody holds the land;
 * - stake: the company's own leases;
 * - drill and oil: the company's derrick.
 */
export function guideTargets(station: Station | null, ops: Pick<OperationsView, "well" | "leases" | "rush">, knowledge: Known, print: Pick<PrintedMap, "hills">, now: number): GuideTarget[] {
  if (station === null) return [];
  const hills = () => print.hills.map((h) => ({ id: `hill:${h.id}`, label: h.name, x: h.x, y: h.y, r: h.radius * 1.15 }));
  if (station === "scout") {
    // A hill whose crest the party has walked is done with: the ring moves the eye on to the next.
    const walked = new Set(knowledge.evidence.flatMap((e) => (e.kind === "walked" ? [e.surveyId] : [])));
    const open = print.hills.filter((h) => { const s = SURVEYS.find((x) => insidePoly(x.poly, h.x, h.y)); return !s || !walked.has(s.id); });
    return open.length ? hills().filter((t) => open.some((h) => `hill:${h.id}` === t.id)) : hills();
  }
  if (station === "read" || station === "lease") {
    const ids = new Set<string>();
    for (const e of knowledge.evidence) {
      if (e.kind !== "surfaceSign" || e.sign === "mound" || !e.surveyId) continue;
      if (!activeLease(ops.leases, e.surveyId, now) && !rivalHolder(ops.rush, e.surveyId, now)) ids.add(e.surveyId);
    }
    const out = [...ids].map(surveyTarget).filter((t): t is GuideTarget => !!t);
    return out.length ? out : hills();
  }
  if (station === "stake") {
    return ops.leases.leases.filter((l) => l.status === "active" && l.expiresAt > now).map((l) => surveyTarget(l.surveyId)).filter((t): t is GuideTarget => !!t);
  }
  const w = ops.well;
  return w ? [{ id: `well:${w.id}`, label: w.name, x: w.x, y: w.y, r: 0.32 }] : [];
}
