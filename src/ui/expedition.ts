/**
 * Find the Fun step 3: where to send the party next, as one order. A round is the surveys about a printed hill
 * that the party has not yet walked, nearest first: the hill's own survey, then the land around it. Built from
 * what any player can see (the printed hills and the company's own record of where it has walked), never from
 * the ground's hidden truth.
 */
import { SURVEYS, centroid, insidePoly, type Survey } from "../content/geography/surveys";
import { FIELD_COSTS, WALK_DAYS, type KnowledgeView, type PrintedMap } from "../sim";

export interface Round {
  hill: PrintedMap["hills"][number];
  surveys: Survey[];
  days: number;
  cents: number;
  /** The second, wider ring: the hill's own neighbourhood is walked out. */
  further: boolean;
  /** A second look at land already walked: one walk easily misses a faint sign. */
  again: boolean;
}

/** At most this many surveys a round: a week or two in the saddle, not a season. */
export const ROUND_MAX = 5;

/** At most this many looks at one survey before the planner stops offering it. */
export const LOOKS_MAX = 3;

/**
 * The surveys about one hill, within `reach` hill-radii of its crest, walked fewer than `looks` times: the least
 * walked first, then the nearest.
 */
function about(hill: Round["hill"], walks: Map<string, number>, reach: number, looks: number): Survey[] {
  return SURVEYS
    .map((s) => { const [cx, cy] = centroid(s.poly); return { s, d: insidePoly(s.poly, hill.x, hill.y) ? 0 : Math.hypot(cx - hill.x, cy - hill.y), n: walks.get(s.id) ?? 0 }; })
    .filter(({ d, n }) => n < looks && d <= hill.radius * reach)
    .sort((a, b) => a.n - b.n || a.d - b.d)
    .slice(0, ROUND_MAX)
    .map(({ s }) => s);
}

/** The next round worth riding, hill by hill in the print's order: close in first, then further out. */
export function nextRound(print: Pick<PrintedMap, "hills">, knowledge: Pick<KnowledgeView, "evidence">): Round | null {
  const walks = new Map<string, number>();
  for (const e of knowledge.evidence) if (e.kind === "walked") walks.set(e.surveyId, (walks.get(e.surveyId) ?? 0) + 1);
  // First every hill close in, then further out; then a second and third look close in, where signs cluster.
  const passes = [[2.4, 1, false], [4.5, 1, true], [2.4, 2, false], [2.4, LOOKS_MAX, false]] as const;
  for (const [reach, looks, further] of passes) {
    for (const hill of print.hills) {
      const surveys = about(hill, walks, reach, looks);
      if (!surveys.length) continue;
      const days = surveys.reduce((a, s) => a + WALK_DAYS(s.acres), 0);
      return { hill, surveys, days, cents: days * FIELD_COSTS.walkDayCents, further, again: looks > 1 };
    }
  }
  return null;
}

/** "$4.50", "$1": a round's cost as the plate writes small sums. */
export const roundCost = (cents: number) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
