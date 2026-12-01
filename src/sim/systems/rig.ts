/**
 * Cable-tool drilling (docs/DESIGN.md §4.3), simplified for play but driven by the real ground.
 *
 * Every five game minutes the walking beam has struck a few hundred blows. How much hole they
 * make depends on:
 *   - contact: whether the temper screw has the tools just touching bottom (the player's
 *     rhythm), short of it (wasted blows) or with slack in the line (weak blows, crooked
 *     hole, stuck tools);
 *   - the rock at the bit (truth), the bit's sharpness, and the cuttings cushioning it.
 * Sands left uncased heave into the hole. Hydrocarbons are reached only where the truth has
 * them, and then the well comes in.
 */
import { CommandRejected, type Command, type Json, type System, type SystemContext } from "../core/engine";
import { MINUTES_PER_DAY, toCalendar } from "../core/time";
import { ftToM } from "../math/units";
import { SURVEYS, insidePoly, type Survey } from "../../content/geography/surveys";
import { generateGeology, rockAt, type Lithology, type RockAt } from "../geology/truth/model";
import type { AccountEvidence, SampleEvidence } from "../knowledge/types";
import { readSpot } from "../knowledge/reading";
import { reckon, type Reckoning } from "../company/reckoning";
import { accountOf, wellSpent } from "../company/account";
import { accruedCents, COSTS, emptyOutcome, RIG_VALUE, STARTING_CASH, type ClientOffer, type ContractingBook, type HiredRig, type Operation, type OperationsState, type Well } from "../operations";
import { cashCents, debtCents, dollarsToCents, emptyLedger, pay, post, receive } from "../company/ledger";
import { rngUnit } from "../core/rng";
import { activeLease, askingTerms, emptyLeaseBook, ownerAccepts, publicNews, REFUSAL_DAYS, surveyById, termEnd, type PublicNews } from "../company/leases";
import { printedMap } from "../surface/print";
import { CAP_COST, emptyProductionBook, HAULING_CENTS, oilPriceCents } from "../company/production";
import { drawDay, drawWanted, emptyField, openTap, potentialToday } from "../hidden/reservoir";
import { baseRateCents, haulShare, newHaulState, nextFactor, nextTeams, railPoint, teamDaysPerBbl, worthHauling, type HaulState } from "../company/haul";
import { LINE, lineCentsPerBbl, lineFor, lineOpen, PURCHASERS, worthALine, type GatheringLine } from "../company/purchaser";
import { resolveRival } from "../hidden/rivals";
import { chooseSite, contractorName, excitement, HOLE, idleRig, OPERATORS, present, RIGS, RUSH, unmetDemand, venturesPerDay } from "../rush/decide";
import { emptyRush, rivalHolder, type Contractor, type PublicWell, type RivalWell, type WaitingVenture } from "../rush/types";
import type { CommercialState, ContractorBooks } from "../commercial";
import { affordableFt, CONTRACT, depositLimits, leaves, MIN_DEPOSIT_CENTS, priorJobCents, settlement, termsFor, termsForFt, ventureCapitalCents } from "../commercial/contracts";
import { ACCRUAL_UNITS, RATE_PERCENT, BORROW_STEP_CENTS, creditLimitCents, dayAccrual, emptyBank, RIG_RESALE, STRIKES_TO_FORECLOSE, USED_RIG_PRICE } from "../company/bank";
import { CONTRACT_DAYS, CONTRACT_PAY, CONTRACT_WAGES, contractOffered, recoveryPaths, type Position } from "../company/recovery";
import { candidatesFor, contractorDriller, dayRateCents, emptyCrew, emptyRecord, type Driller, type DrillerRecord } from "../company/crew";
import { abilityOf } from "../hidden/drillers";
import { assess, noFootage, type Advice, type Observations } from "../company/judgement";
import { MAX_NOTES, type DeclineMemo, type DrillerNote, type Recommendation } from "../company/crew";
import { DRIVE, DRIVE_ALLOWANCE_FT, drivePipeCents, MAX_STRINGS, MIN_STRING_FT, PIPE, pullDays, SALVAGE, salvageFraction, stringCostCents, waterCut, type DriveJob } from "../company/casing";
import { seatSeals } from "../hidden/casing";
import { activeHole, beginHole, clientHole, companyHoles, holesBegun, latestHole, pulling, rigJob, workedHole } from "../company/rigs";
import { principalOf } from "../rush/principals";
import { BREAKDOWN, breakdownOf, CUTTINGS_PER_FT, isRestDay, SUNDAY_WORDS, ROP_SCALE } from "../drilling/pace";
import { collapseSeverity, openRunning, runningAt } from "../hidden/quicksand";
import { SURVEYS as ALL_SURVEYS } from "../../content/geography/surveys";

type Ctx = SystemContext<Json>;
const S = (ctx: Ctx) => ctx.state as unknown as OperationsState;

export const TICK_MINUTES = 5;
/** Dollars and cents, as the books write them ("$12" or "$12.50"). */
const usd = (cents: number) => "$" + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
const H = TICK_MINUTES / 60;

/** Penetration (ft/hour) with a sharp bit, square blows and a clean hole. */
export const ROP: Record<Lithology, number> = { clay: 9, sand: 13, gravel: 7, caprock: 2.2, salt: 5 };
const WEAR: Record<Lithology, number> = { clay: 0.0016, sand: 0.003, gravel: 0.005, caprock: 0.02, salt: 0.002 };
/** How fast the temper screw lets out line while the driller feeds (ft/hour). */
export const FEED_RATE = 12;
/** The tools strike squarely while the line is let out up to this far past bottom (ft). */
export const SWEET_FT = 3;
export const MAX_DEPTH_FT = 2500;
const RIGUP_DAYS = 3;
/** Sand working in under a shoe seated in sand counts as this much open sand (provisional). */
export const LEAK_FT = 18;
/**
 * Driving pipe (provisional rates; the practice is documented, docs/research §0). Feet an hour
 * the shoe goes down under the maul with no friction yet, by the ground at the shoe; running
 * sand gives way faster. Friction builds with the length driven: past a practical length of
 * about 80–100 ft (Isler 1902) the pipe goes down ever harder, a range, not a wall, set by the
 * pipe's size, the driller's hand and the ground.
 */
const DRIVE_RATE: Record<Lithology, number> = { sand: 3.2, gravel: 1.3, clay: 1.1, caprock: 0.12, salt: 0.25 };
const DRIVE_REACH_FT = 90;
/** Bigger pipe grips more ground. */
const DRIVE_DIAMETER = [0.85, 1.0, 1.15];
/** When he calls refusal (feet made in two hours, times this): a habit of temperament. */
const REFUSAL_CALL: Record<string, number> = { cautious: 1.5, economical: 1.15, methodical: 1.0, aggressive: 0.5 };
/** Running sand: how fast it flows into open hole (ft/hour at full strength), and how far it heaves up as the bailer comes out (ft). Provisional. */
const RUN_INFLOW = 14;
const RUN_HEAVE = 45;

/** An idle rig (nobody on the line, or stuck tools left waiting) stops the clock every three hours. */
export const IDLE_WARN_TICKS = 36;
/** Warn once a well when cash covers only this many more days of rig time. */
export const LOW_FUNDS_DAYS = 3;

const rock = (ctx: Ctx, w: Well, ft: number): RockAt => rockAt(generateGeology(ctx.seed), w.x, w.y, ftToM(ft));

/** How squarely the tools strike, from how far the line is let out past bottom. */
export function contactFor(slackFt: number): number {
  if (slackFt < 0) return Math.max(0, 1 + slackFt / 0.6);
  if (slackFt <= SWEET_FT) return 1;
  return Math.max(0.12, 1 - (slackFt - SWEET_FT) / 4);
}

function opMinutes(op: Operation, depthFt: number): number {
  const trip = depthFt / 100; // hundreds of feet of line to pull and run
  switch (op) {
    case "bail": return 20 + trip * 7;
    case "dress": return 90 + trip * 10;
    case "case": return 240 + trip * 25;
    case "fish": return 8 * 60;
    case "drive": return 240 + trip * 25;
    case "swage": return DRIVE.swageDays * MINUTES_PER_DAY;
    case "rigup": return RIGUP_DAYS * MINUTES_PER_DAY;
    // Step 5.2: a repair's length is drawn when the rig breaks down (drilling/pace.ts).
    case "repair": return 0;
  }
}

function report(ctx: Ctx, kind: string, message: string, interrupt: boolean): void {
  ctx.emit({ type: "rig.report", severity: interrupt ? "notice" : "info", interrupt, data: { kind, message } });
}

function words(r: RockAt, near: { gas: boolean }): Pick<SampleEvidence, "lith" | "call" | "show"> {
  const lith = r.lithology === "caprock" ? "rock" : r.lithology === "gravel" ? "gravel" : r.lithology;
  let call = { clay: "blue clay", sand: "grey sand", gravel: "sand and gravel", caprock: "hard rock, gypsum and lime", salt: "rock salt" }[r.lithology];
  let show: SampleEvidence["show"];
  if (r.fluid === "sulphurWater") { call += ", sulphur water"; show = "sulphur"; }
  else if (r.fluid === "water" && r.lithology !== "clay") call += ", water";
  if (near.gas) { call += ", gas bubbling in the bailer"; show = "gas"; }
  return { lith: lith as SampleEvidence["lith"], call, ...(show ? { show } : {}) };
}

/** Gas leaks a little way up from a charged trap: a show before the pay. */
function gasBelow(ctx: Ctx, w: Well): boolean {
  for (let ft = w.depthFt; ft < w.depthFt + 40; ft += 5) {
    const r = rock(ctx, w, ft);
    if (r.fluid === "gas" || r.fluid === "oil") return true;
  }
  return false;
}

/**
 * Chips of gypsum in the cuttings: over a salt stock they come more often as the rock nears
 * (within about a hundred feet), but the clays of the coast carry a little gypsum anywhere, so the
 * sign is no proof. Observation, with misses and false alarms.
 */
export const GYPSUM = { reachFt: 100, near: 0.25, close: 0.85, stray: 0.03 } as const;
function gypsumChips(ctx: Ctx, w: Well, here: RockAt): boolean {
  if (here.lithology === "caprock" || here.lithology === "salt") return false;
  let to: number | null = null;
  for (let ft = 5; ft <= GYPSUM.reachFt; ft += 5) if (rock(ctx, w, w.depthFt + ft).lithology === "caprock") { to = ft; break; }
  const p = to === null ? GYPSUM.stray : GYPSUM.near + (GYPSUM.close - GYPSUM.near) * (1 - to / GYPSUM.reachFt);
  return ctx.random("rig:gypsum") < p;
}

/**
 * A rainbow of oil on the bailer water: oil leaks up a little way from an oil-bearing bed into the
 * waters above it, so the film comes more often as the bit nears oil (within about 150 ft). Lignite
 * and old wood in the clays leave a stray film now and then, so it is no proof. Observation, with
 * misses and false alarms; the bed itself is never named.
 */
export const SHEEN = { reachFt: 150, near: 0.15, close: 0.7, stray: 0.02 } as const;
function oilSheen(ctx: Ctx, w: Well, here: RockAt): boolean {
  if (here.lithology === "salt" || here.fluid === "oil" || here.fluid === "gas") return false;
  let to: number | null = null;
  for (let ft = 5; ft <= SHEEN.reachFt; ft += 5) if (rock(ctx, w, w.depthFt + ft).fluid === "oil") { to = ft; break; }
  const p = to === null ? SHEEN.stray : SHEEN.near + (SHEEN.close - SHEEN.near) * (1 - to / SHEEN.reachFt);
  return ctx.random("rig:sheen") < p;
}

function bail(ctx: Ctx, w: Well): void {
  const st = S(ctx);
  const at = Math.max(w.lastBailFt, w.depthFt - 1);
  const r = rock(ctx, w, at);
  const said = words(r, { gas: gasBelow(ctx, w) });
  const gyp = gypsumChips(ctx, w, r);
  const sheen = oilSheen(ctx, w, r);
  const call = `${said.call}${gyp ? ", a few chips of gypsum" : ""}${sheen ? ", a rainbow of oil on the water" : ""}`;
  const sample: SampleEvidence = {
    id: `rs-${st.next++}`, t: ctx.now, provenance: "observed", kind: "sample", wellId: w.id, x: w.x, y: w.y,
    topFt: Math.round(w.lastBailFt), baseFt: Math.round(w.depthFt), ...said, call, ...(gyp ? { gypsum: true } : {}), ...(sheen ? { sheen: true } : {}),
  };
  if (sample.baseFt > sample.topFt) st.samples.push(sample);
  // Bails from about the same bottom: a run that ends only when the hole is 5 ft deeper than where it began.
  if (!w.noHole || w.depthFt > w.noHole.fromFt + NO_HOLE_FT) w.noHole = { fromFt: w.depthFt, at: ctx.now, bails: 0 };
  else w.noHole.bails++;
  observeStrings(ctx, w);
  // How much sand came in beyond the cuttings since the last bail: the crew sees it in the bailer.
  const hours = Math.max(0.5, (ctx.now - (w.lastBailAt ?? w.spudAt)) / 60);
  w.lastInflow = Math.round(((w.sandInFt ?? 0) / hours) * 10) / 10;
  w.lastBailAt = ctx.now;
  // Running sand heaves up the hole as the bailer comes out (Isler: 30–40 ft at a touch of the tools).
  const run = openRunning(ctx.seed, w.x, w.y, w.casedFt, w.depthFt);
  const heave = run.peak > 0.2 ? Math.min(35, RUN_HEAVE * run.peak * run.peak * Math.min(1, run.ft / 30)) : 0;
  w.fillFt = heave;
  w.sandInFt = heave;
  w.lastBailFt = w.depthFt;
  w.reachFt = w.depthFt + 1;
  const tell = w.lastInflow >= 4 ? " The sand comes back in as fast as it is bailed." : w.lastInflow >= 1.5 ? " Sand keeps coming back into the hole." : "";
  const heaved = heave >= 6 ? ` It heaved up about ${Math.max(5, Math.round(heave / 5) * 5)} ft as the bailer came out.` : "";
  report(ctx, "bailed", `Bailed at ${Math.round(w.depthFt)} ft: ${sample.call}.${tell}${heaved}`, false);
}

/** Step 4: the contractor whose rig is on the company's well, if it is hired. */
function hiredBy(st: OperationsState, w: Well | null | undefined): Contractor | undefined {
  return w?.hired ? st.rush.contractors?.find((c) => c.id === w.hired!.contractor) : undefined;
}

/** A contractor's driller (made on its arrival; a contractor from before step 4 is given his). */
function drillerOfContractor(seed: string, c: Contractor): Driller {
  return (c.driller ??= contractorDriller(seed, c.id));
}

/**
 * Step 4, operator and driller apart: the man working this hole. On the company's own rig, the
 * company's driller; on a hired rig, the contractor's. Every judgement of the hole is his.
 */
function drillerOf(ctx: Ctx, w: Well): Driller {
  const st = S(ctx);
  const c = hiredBy(st, w);
  return c ? drillerOfContractor(ctx.seed, c) : st.crew.driller;
}

/** By the foot, the contractor carries the hole: its driller decides fishing and when a hole is lost. */
const byFoot = (w: Well) => w.hired?.form === "footage";

/**
 * How the driller works the line: from his hidden ability and his temperament.
 * Temperament is a tendency (how far he leads the line, how soon he bails), not a skill.
 */
function habits(ctx: Ctx, w: Well): { lead: number; spread: number; lapse: number; bailAt: number; dressAt: number } {
  const d = drillerOf(ctx, w), a = abilityOf(ctx.seed, d.id);
  const t = d.temperament;
  return {
    lead: 1.2 + (t === "aggressive" ? 0.5 : t === "cautious" ? -0.3 : 0),
    spread: 0.8 + 3.0 * (1 - a.feel),
    lapse: (1 - a.reliability) * 0.002,
    bailAt: 7.5 - 4 * a.judgement + (t === "methodical" ? -1.2 : t === "aggressive" ? 1 : 0),
    dressAt: 0.15 + 0.4 * a.judgement + (t === "cautious" ? 0.05 : t === "economical" ? -0.05 : 0),
  };
}

/** Unanswered advice lapses after this much play (minutes). */
export const ADVICE_LAPSE_MINUTES = 60;

/**
 * Step 5: what a cost on a hole is paid from. On a venture's hole the venture pays for its pipe
 * (D3) and, by the day, its fishing (D5), out of its own money; everything else on any hole, and
 * every cost on the company's own, is the company's.
 */
function venturePays(w: Well, what: "pipe" | "fishing"): boolean {
  return !!w.client && (what === "pipe" || w.client.form === "day");
}
/** Step 5: a venture's money left for its hole (cents): its capital after the derrick, less what it has paid out. */
function ventureLeft(st: OperationsState, w: Well): number {
  const k = st.commercial?.contracts?.[w.client!.rivalId];
  return Math.max(0, (k?.capitalCents ?? 0) - (k?.spentCents ?? 0));
}
function canPay(st: OperationsState, w: Well, what: "pipe" | "fishing", cents: number): boolean {
  return venturePays(w, what) ? ventureLeft(st, w) >= cents : available(st) >= cents;
}
/** Pay (or, negative, take back) a cost on a hole from whoever pays it. */
function payFor(ctx: Ctx, w: Well, what: "pipe" | "fishing", memo: string, cents: number): void {
  const st = S(ctx);
  if (venturePays(w, what)) {
    const k = commercialOf(st).contracts![w.client!.rivalId]!;
    k.spentCents = (k.spentCents ?? 0) + cents;
    return;
  }
  const ref = { wellId: w.id, surveyId: w.surveyId };
  if (cents >= 0) pay(st.ledger, ctx.now, "drilling", memo, "drilling", cents, ref);
  else receive(st.ledger, ctx.now, "drilling", memo, "drilling", -cents, ref);
}

/** Run the next string now (the player's order, his accepted advice, or his own judgement). */
function caseNow(ctx: Ctx, w: Well): void {
  if (w.busy || w.status !== "drilling" || w.drive) throw new CommandRejected("Not now.");
  if (w.strings.length >= MAX_STRINGS) throw new CommandRejected(`No smaller pipe will go inside the ${PIPE[MAX_STRINGS - 1]!.name}. The rest of this hole is open.`);
  if (w.depthFt - w.casedFt < MIN_STRING_FT) throw new CommandRejected("The hole is cased almost to bottom already.");
  const cost = stringCostCents(w.strings.length, Math.round(w.depthFt));
  if (!canPay(S(ctx), w, "pipe", cost)) throw new CommandRejected(`The ${PIPE[w.strings.length]!.name} to ${Math.round(w.depthFt)} ft costs $${Math.ceil(cost / 100)}.`);
  startOp(ctx, w, "case");
}

/** Run a fishing job now. */
function fishNow(ctx: Ctx, w: Well, memo = ""): void {
  if (w.status !== "stuck" || w.busy) throw new CommandRejected("The tools are not stuck.");
  const st = S(ctx);
  // Step 4: by the foot, the contractor pays for its own fishing.
  const contractor = byFoot(w) ? hiredBy(st, w) : undefined;
  const charge = (cents: number, what: string) => {
    if (contractor) { const b = booksOf(st, contractor); b.cashCents -= cents; b.spentCents += cents; b.marginCents -= cents; return; }
    payFor(ctx, w, "fishing", what, cents);
  };
  if (w.collapse) {
    // Swaging the crushed pipe: dear, slow, and never a sure thing; after a few tries there is nothing to hold.
    if (w.collapse.attempts >= DRIVE.swageAttempts) throw new CommandRejected("There is nothing left in the hole to take hold of. The hole is lost.");
    if (contractor ? booksOf(st, contractor).cashCents < DRIVE.swageCents : !canPay(st, w, "fishing", DRIVE.swageCents)) throw new CommandRejected(`A swaging job costs $${DRIVE.swageCents / 100}.`);
    charge(DRIVE.swageCents, `Swaging job on the collapsed pipe in the ${w.name}${memo}`);
    recordOf(st, w).fishing++;
    w.fishCount++;
    startOp(ctx, w, "swage");
    return;
  }
  if (contractor ? booksOf(st, contractor).cashCents < dollarsToCents(COSTS.fishing) : !canPay(st, w, "fishing", dollarsToCents(COSTS.fishing))) throw new CommandRejected(`A fishing job costs $${COSTS.fishing}.`);
  charge(dollarsToCents(COSTS.fishing), `Fishing job on the ${w.name}${memo}`);
  recordOf(st, w).fishing++;
  w.fishCount++;
  startOp(ctx, w, "fish");
}

/** The drive head and clamps: reusable, bought once. */
function buyDriveHead(ctx: Ctx): void {
  const st = S(ctx);
  if (st.tools.driveHead) return;
  if (available(st) < DRIVE.headCents) throw new CommandRejected(`A drive head and clamps cost $${DRIVE.headCents / 100}.`);
  pay(st.ledger, ctx.now, "equipment", "Drive head and clamps, bought", "equipment", DRIVE.headCents);
  st.tools.driveHead = true;
}

/** What the pipe for driving the next string about 100 ft below the present bottom costs (cents). */
function driveEstimateCents(st: OperationsState, w: Well): number {
  return w.strings.length < MAX_STRINGS ? drivePipeCents(w.strings.length, Math.round(w.depthFt) + DRIVE_ALLOWANCE_FT) : 0;
}

/** Start driving the next string (the player's order, his accepted advice, or his own judgement). */
function driveNow(ctx: Ctx, w: Well): void {
  if (w.busy || w.status !== "drilling" || w.drive) throw new CommandRejected("Not now.");
  if (w.strings.length >= MAX_STRINGS) throw new CommandRejected(`No smaller pipe will go inside the ${PIPE[MAX_STRINGS - 1]!.name}. The rest of this hole is open.`);
  const st = S(ctx);
  if (!st.tools.driveHead) throw new CommandRejected(`Driving pipe needs a drive head and clamps ($${DRIVE.headCents / 100}).`);
  const est = driveEstimateCents(st, w);
  if (!canPay(st, w, "pipe", est)) throw new CommandRejected(`Drive pipe for about ${DRIVE_ALLOWANCE_FT} ft of driving, with its shoe, costs about $${Math.ceil(est / 100)}.`);
  startOp(ctx, w, "drive");
}

/** Feet the shoe has made in about the last two hours of driving. */
function madeLately(d: DriveJob): number {
  const back = d.log[Math.max(0, d.log.length - 3)];
  return back ? Math.max(0, d.shoeFt - back.ft) : 0;
}

/** The crew sees water rise wherever new hole is made through a water sand. */
function noteWater(w: Well, here: RockAt, cut: number): void {
  if (cut <= 0 || (here.lithology !== "sand" && here.lithology !== "gravel") || (here.fluid !== "water" && here.fluid !== "sulphurWater")) return;
  const last = w.waterFt[w.waterFt.length - 1];
  if (last && w.depthFt - cut - last[1] < 5) last[1] = w.depthFt;
  else w.waterFt.push([w.depthFt - cut, w.depthFt]);
}

/** One rig tick of driving: the shoe goes down, harder as the pipe takes hold; the joints and the pipe take the strain. */
function driveTick(ctx: Ctx, w: Well): void {
  const st = S(ctx);
  const d = w.drive!;
  if (d.refused && !d.pounding) return; // waiting on the call: rig time runs on
  const man = drillerOf(ctx, w), a = abilityOf(ctx.seed, man.id);
  const here = rock(ctx, w, d.shoeFt + 0.5);
  const s = runningAt(ctx.seed, w.x, w.y, d.shoeFt);
  const reach = DRIVE_REACH_FT * DRIVE_DIAMETER[d.size]! * (0.6 + 0.8 * a.feel) * (0.85 + 0.3 * rngUnit(ctx.seed, "drive", w.id, d.size));
  const fric = d.drivenFt / reach;
  const rate = (DRIVE_RATE[here.lithology] * (1 + 1.2 * s) * (0.8 + 0.3 * a.reliability)) / (1 + fric ** 4);
  const cut = rate * H;
  d.shoeFt += cut;
  d.drivenFt += cut;
  if (d.shoeFt > w.depthFt) {
    const made = d.shoeFt - w.depthFt;
    w.depthFt = d.shoeFt;
    noteWater(w, here, made);
    if (w.auto) recordOf(st, w).feet += made;
  }
  if (w.auto) recordOf(st, w).ticks++;
  w.rop = rate;
  w.fillFt = 0;
  const last = d.log[d.log.length - 1];
  if (!last || ctx.now - last.t >= 60) { d.log.push({ t: ctx.now, ft: Math.round(d.shoeFt * 10) / 10 }); if (d.log.length > 12) d.log.shift(); }
  const pipe = PIPE[d.size]!.name;
  // Every blow strains the joints a little; pounding past refusal strains them far more, and may crush the pipe.
  const excess = Math.max(0, fric - 1);
  const joint = (0.0015 * fric + (d.pounding ? 0.08 : 0.02) * excess) * (1.3 - a.reliability);
  const crush = (d.pounding ? 0.015 : 0.002) * excess * (0.4 + s + d.shoeFt / 1000) * (1.2 - 0.4 * a.reliability);
  if (ctx.random("rig:joint") < joint * H) {
    // Find the Fun step 2: news when the driller has the rig (what follows is his to decide, or to ask); a call to the controls by hand.
    report(ctx, "parted", `The maul came down dead on the ${pipe}: a joint has parted somewhere above the shoe. It will drive no further.`, !w.auto);
    setDrive(ctx, w, true);
    return;
  }
  if (ctx.random("rig:crush") < crush * H) return collapseNow(ctx, w);
  const atShoe = rock(ctx, w, d.shoeFt);
  if (atShoe.fluid === "oil" || atShoe.fluid === "gas") {
    setDrive(ctx, w, false);
    finish(ctx, w, "gusher", atShoe.fluid === "oil" ? `OIL. The ${w.name} came in at ${Math.round(w.depthFt)} ft as the pipe went down, and is flowing over the crown block.` : `GAS. The ${w.name} blew in a gas sand at ${Math.round(w.depthFt)} ft as the pipe went down.`);
    return;
  }
  const lately = madeLately(d);
  if (d.log.length >= 3) d.peak = Math.max(d.peak ?? 0, lately);
  // Past refusal the pipe can stop altogether: then it is set where it stands.
  if (d.pounding && d.log.length >= 3 && lately < 0.1) {
    report(ctx, "refused", `The ${pipe} will not go another inch at ${Math.round(d.shoeFt)} ft. It is set there.`, !w.auto);
    setDrive(ctx, w, false);
    return;
  }
  // He calls refusal when the pipe has all but stopped: when, depends on his judgement and temper.
  if (!d.refused && d.drivenFt >= 10 && d.log.length >= 3) {
    // By the feel of the maul: the pipe going down a quarter as fast as it did, or barely at all.
    const callAt = Math.max(0.35, 0.25 * (d.peak ?? 0)) * (REFUSAL_CALL[man.temperament] ?? 1) * (1 + (rngUnit(ctx.seed, "refusal", w.id, d.size) - 0.5) * (1 - a.judgement) * 1.2);
    if (lately < callAt) {
      d.refused = true;
      report(ctx, "refusal", `The ${pipe} is going down hard: ${lately < 1 ? `${Math.max(1, Math.round(lately * 12))} inches` : `${lately.toFixed(1)} ft`} in two hours, ${Math.round(d.drivenFt)} ft driven. ${man.name} calls it refusal.`, !w.auto);
    }
  }
  if (w.depthFt >= MAX_DEPTH_FT) setDrive(ctx, w, false);
}

/** Settle the drive pipe against what was bought: unused joints go back; pipe driven past the allowance is paid for. */
function settleDrivePipe(ctx: Ctx, w: Well, shoe: number): number {
  const st = S(ctx), d = w.drive!;
  const cost = drivePipeCents(d.size, shoe);
  const diff = cost - d.paidCents, ref = { wellId: w.id, surveyId: w.surveyId };
  const pipe = PIPE[d.size]!.name;
  if (w.client) { if (diff !== 0) payFor(ctx, w, "pipe", "", diff); }
  else if (diff > 0) pay(st.ledger, ctx.now, "drilling", `${pipe} drive pipe driven past the joints brought out, to ${shoe} ft`, "drilling", diff, ref);
  else if (diff < 0) receive(st.ledger, ctx.now, "drilling", `Unused ${pipe} drive pipe returned to the supply house`, "drilling", -diff, ref);
  return cost;
}

/** The driven pipe is set where its shoe stands: paid for, and tested at the next bail. */
function setDrive(ctx: Ctx, w: Well, parted: boolean, quiet = false): void {
  const st = S(ctx);
  const d = w.drive!;
  const shoe = Math.round(d.shoeFt);
  const cost = settleDrivePipe(ctx, w, shoe);
  const pipe = PIPE[d.size]!.name;
  const seatCall = seatCallAt(st, w, shoe);
  w.strings.push({ size: d.size, seatFt: shoe, costCents: cost, setAt: ctx.now, seatCall, observed: "pending", pulled: false, method: "driven", drivenFt: Math.round(d.drivenFt), damage: parted ? "parted" : null });
  w.noHole = null;
  recordOf(st, w).strings++;
  w.drive = null;
  w.casedFt = shoe;
  w.depthFt = Math.max(w.depthFt, shoe);
  w.openSandFt = Math.max(0, w.depthFt - shoe);
  w.leakFt = parted ? LEAK_FT * 1.5 : seatSeals(ctx.seed, w.x, w.y, shoe) ? 0 : LEAK_FT;
  w.reachFt = w.depthFt + 1;
  w.fillFt = 0;
  w.sandInFt = 0;
  w.lastInflow = 0;
  w.lastBailAt = ctx.now;
  if (!parted && !quiet) report(ctx, "cased", `The ${pipe} drive pipe is set at ${shoe} ft, ${Math.round(d.drivenFt)} ft of it driven. The next bail will show whether it shuts off the water.`, false);
}

/** The pipe is crushed in the hole: the tools stop above the collapse. */
function collapseNow(ctx: Ctx, w: Well): void {
  const st = S(ctx);
  const d = w.drive!;
  const shoe = Math.round(d.shoeFt);
  const at = Math.max(Math.round(w.casedFt) + 1, Math.round(d.shoeFt - (0.2 + 0.6 * ctx.random("rig:crushAt")) * d.drivenFt));
  const cost = settleDrivePipe(ctx, w, shoe);
  const pipe = PIPE[d.size]!.name;
  w.strings.push({ size: d.size, seatFt: shoe, costCents: cost, setAt: ctx.now, seatCall: seatCallAt(st, w, shoe), observed: "sand", pulled: false, method: "driven", drivenFt: Math.round(d.drivenFt), damage: "collapsed" });
  recordOf(st, w).strings++;
  recordOf(st, w).stuck++;
  w.drive = null;
  w.status = "stuck";
  w.feeding = false;
  w.collapse = { atFt: at, attempts: 0 };
  report(ctx, "collapsed", `The ${pipe} has collapsed in the hole. The tools stop at about ${at} ft and will not pass. A swaging job might open it out; it might not.`, true);
}

function note(ctx: Ctx, wellId: string, kind: DrillerNote["kind"], text: string): void {
  const notes = S(ctx).crew.notes;
  notes.push({ t: ctx.now, wellId, kind, text });
  if (notes.length > MAX_NOTES) notes.splice(0, notes.length - MAX_NOTES);
}

/** What the driller can see of this hole and the purse: never the ground below the bit. */
function observe(st: OperationsState, w: Well, now: number): Observations {
  const own = st.samples.filter((s) => s.wellId === w.id);
  const last = own[own.length - 1];
  const lastWater = w.waterFt[w.waterFt.length - 1];
  const size = w.strings.length;
  return {
    depthFt: w.depthFt,
    casedFt: w.casedFt,
    stringsLeft: MAX_STRINGS - size,
    nextPipe: size < MAX_STRINGS ? PIPE[size]!.name : null,
    nextCostCents: size < MAX_STRINGS ? stringCostCents(size, Math.round(w.depthFt)) : 0,
    openSandFt: w.openSandFt,
    bottom: last ? { lith: last.lith, call: last.call, ft: last.baseFt } : null,
    waterSeen: w.waterFt.length > 0,
    waterShutOff: !!lastWater && w.strings.some((s) => !s.pulled && s.observed === "dry" && s.seatFt >= lastWater[1]),
    stuck: w.status === "stuck",
    fishCount: w.fishCount,
    cashCents: available(st),
    dayCents: dayRateCents(st.crew),
    fishingCents: dollarsToCents(COSTS.fishing),
    creditRoomCents: Math.max(0, creditLimitCents(st.bank, st.production, oilPriceCents(now)) - debtCents(st.ledger)),
    wellSpentCents: wellSpent(st, w),
    lastShow: lastShow(own),
    inflowFtHr: w.lastInflow ?? 0,
    driving: w.drive ? { pipe: PIPE[w.drive.size]!.name, shoeFt: w.drive.shoeFt, drivenFt: w.drive.drivenFt, lastTwoHoursFt: madeLately(w.drive), refused: w.drive.refused && !w.drive.pounding } : null,
    collapse: w.collapse ?? null,
    driveHead: st.tools.driveHead,
    nextDriveCents: driveEstimateCents(st, w) + (st.tools.driveHead ? 0 : DRIVE.headCents),
    swageCents: DRIVE.swageCents,
    noHole: w.noHole ? { bails: w.noHole.bails, days: (now - w.noHole.at) / MINUTES_PER_DAY } : { bails: 0, days: 0 },
    ...groundOf(st, w, own, now),
  };
}

/** What the company's evidence says about this hole's ground, and what the bailer has shown of the rock. */
function groundOf(st: OperationsState, w: Well, own: readonly SampleEvidence[], now: number): Pick<Observations, "expect" | "rockDry" | "rockFt" | "inSalt" | "gypsumFt" | "sheenFt" | "paceFtDay"> {
  const r = readSpot(st.notebook, w.x, w.y);
  const rockS = own.find((s) => s.lith === "rock");
  const last = own[own.length - 1];
  const gyp = [...own].reverse().find((s) => s.gypsum);
  const sheen = [...own].reverse().find((s) => s.sheen);
  const drillingDays = Math.max(1, (now - w.spudAt) / MINUTES_PER_DAY - RIGUP_DAYS);
  return {
    expect: r.expect ? { lo: r.expect.rockFt[0], hi: r.expect.rockFt[1], basis: r.expect.basis } : null,
    rockDry: r.rockDry,
    rockFt: rockS ? rockS.topFt : null,
    inSalt: last?.lith === "salt",
    gypsumFt: gyp ? gyp.baseFt : null,
    sheenFt: sheen ? sheen.baseFt : null,
    paceFtDay: Math.max(10, w.depthFt / drillingDays),
  };
}

/** The deepest show the bailer has brought up in this hole. */
function lastShow(own: readonly SampleEvidence[]): Observations["lastShow"] {
  for (let i = own.length - 1; i >= 0; i--) {
    const s = own[i]!;
    if (s.show) return { kind: s.show, ft: s.baseFt };
  }
  return null;
}

/** The circumstances a recommendation was made in, to tell when they have materially changed. */
function circumstances(st: OperationsState, w: Well, t: number): DeclineMemo {
  // Cash in hand, as he judges it: credit counts only once it is borrowed.
  const capital = available(st);
  return { depthFt: w.depthFt, openSandFt: w.openSandFt, strings: w.strings.length, stuckCount: w.fishCount + (w.status === "stuck" ? 1 : 0), capitalCents: capital, drivenFt: w.drive?.drivenFt ?? 0, t };
}

/** Hole made, within a run of bails, that still counts as "no hole" (ft): the bailer line shows no more. */
const NO_HOLE_FT = 5;
/** Told to keep at a hole that makes no footage, he says so again after a week of it. */
export const STALL_RAISE_AGAIN_DAYS = 7;

/** A declined recommendation stays declined until the hole has changed enough to matter. */
function stillDeclined(m: DeclineMemo | undefined, now: DeclineMemo, kind: Advice["kind"]): boolean {
  if (!m) return false;
  if (kind === "case" || kind === "drive") return m.strings === now.strings && now.depthFt < m.depthFt + 100 && now.openSandFt < m.openSandFt + 50;
  // Told to drive on past refusal, he lets the pipe go another 15 ft before he calls it again.
  if (kind === "setdrive") return (now.drivenFt ?? 0) < (m.drivenFt ?? 0) + 15;
  // Told once to drill on, he raises money again only when the cash in hand has fallen by a third, or the hole is 300 ft deeper.
  if (kind === "quit" || kind === "decide") return now.depthFt < m.depthFt + 300 && (now.capitalCents ?? 0) > (m.capitalCents ?? 0) * (2 / 3);
  // Told to keep bailing a hole that makes no hole: until it makes hole, or a week has gone by.
  if (kind === "stalled") return now.depthFt < m.depthFt + 5 && m.strings === now.strings && (now.t ?? 0) - (m.t ?? 0) < STALL_RAISE_AGAIN_DAYS * MINUTES_PER_DAY;
  return m.stuckCount === now.stuckCount && m.strings === now.strings;
}

function decline(ctx: Ctx, r: Recommendation): void {
  const st = S(ctx);
  const w = workedHole(st) ?? latestHole(st);
  st.crew.pending = null;
  if (w) st.crew.declined[r.kind] = circumstances(st, w, ctx.now);
  if (w && w.id === r.wellId) (w.unheeded ??= {})[r.kind] = (w.unheeded[r.kind] ?? 0) + 1;
  if (r.kind === "setdrive" && w?.drive) w.drive.pounding = true;
  note(ctx, r.wellId, "advice", r.kind === "case" ? "No pipe, then. I'll drill on." : r.kind === "drive" ? "No drive pipe, then. I'll drill on." : r.kind === "setdrive" ? "Drive on, then. I'll keep the maul going." : r.kind === "fish" ? "No fishing job, then." : r.kind === "stalled" ? "We'll keep bailing, then." : "We'll keep at it, then.");
}

/** Short jobs that pipe waits for: the bailer run, the bit dressed. */
const SHORT_JOBS: readonly Operation[] = ["bail", "dress"];

/**
 * Pipe agreed or ordered while the bailer is in the hole (or the bit being dressed) waits for that
 * job: in running sand the rig is bailing nearly all the time. True when it has been put off.
 */
function afterThisJob(ctx: Ctx, w: Well, kind: "case" | "drive"): boolean {
  if (!w.busy || !SHORT_JOBS.includes(w.busy.op) || w.status !== "drilling" || w.drive) return false;
  S(ctx).crew.agreed = { kind, wellId: w.id };
  const job = w.busy.op === "bail" ? "the bailer is out of the hole" : "the bit is dressed";
  note(ctx, w.id, "acted", `${kind === "case" ? "Running the pipe" : "Driving the pipe"} as soon as ${job}.`);
  return true;
}

/** Do the pipe job put off for the bailer, now that it is done; if it can no longer be done, say why. */
function doAgreed(ctx: Ctx, w: Well): void {
  const st = S(ctx);
  const a = st.crew.agreed!;
  st.crew.agreed = null;
  if (a.wellId !== w.id || w.status !== "drilling") return;
  try {
    if (a.kind === "case") caseNow(ctx, w);
    else { buyDriveHead(ctx); driveNow(ctx, w); }
    note(ctx, w.id, "acted", a.kind === "case" ? "Running the pipe, as agreed." : "Putting the drive head on, as agreed.");
  } catch (err) {
    if (!(err instanceof CommandRejected)) throw err;
    notice(ctx, `${drillerOf(ctx, w).name} could not ${a.kind === "case" ? "run the pipe" : "drive the pipe"}: ${err.message}`);
  }
}

/** The recovery reserve: his own spending never leaves less than this in hand. */
function reserveCents(st: OperationsState): number {
  return CONTRACT_WAGES * 100 + 3 * dayRateCents(st.crew);
}

/**
 * The driller with the tools looks at the hole and, when he sees cause, recommends: asking
 * first, or acting within the month's budget if trusted to. He does not repeat himself.
 */
/** What the driller would say of the hole now, in a sentence (words only: it changes nothing). */
function standingCounsel(ctx: Ctx, w: Well): string {
  const st = S(ctx);
  const man = drillerOf(ctx, w);
  const a = abilityOf(ctx.seed, man.id);
  const bucket = Math.floor(w.depthFt / 25);
  const advice = assess(observe(st, w, ctx.now), a, man.temperament, rngUnit(ctx.seed, "judge", w.id, bucket), rngUnit(ctx.seed, "judge2", w.id, bucket));
  if (!advice) return "";
  return advice.kind === "abandon" ? ` ${man.name}'s counsel stands: plug it.` : advice.kind === "fish" ? ` ${man.name}'s counsel: a fishing job, about ${usd(advice.costCents)}.` : "";
}

function consult(ctx: Ctx, w: Well): void {
  const st = S(ctx);
  const crew = st.crew;
  const man = drillerOf(ctx, w);
  const status = w.status as Well["status"];
  // Advice left unanswered while an hour of play ran on is taken as "drill on"; so is advice the hole has outrun.
  if (crew.pending && (crew.pending.wellId !== w.id || ctx.now > crew.pending.t + ADVICE_LAPSE_MINUTES || status === "gusher" || status === "dry" || !w.auto)) {
    const lapsed = crew.pending.wellId === w.id && ctx.now > crew.pending.t + ADVICE_LAPSE_MINUTES && status !== "gusher" && status !== "dry" && w.auto;
    const kind = crew.pending.kind;
    decline(ctx, crew.pending);
    // Advice left unanswered is taken as an answer: he says what he took it to mean, so silence is never lost.
    if (lapsed) notice(ctx, `${man.name}: no word from you, so ${status === "stuck" ? `${kind === "fish" ? "no fishing job" : "the hole is not plugged"}: the tools stay fast at ${Math.round(w.depthFt)} ft, and the crew waits on your order` : kind === "case" || kind === "drive" ? "no pipe: I'll drill on with the hole open" : "I'll keep at it"}.`);
  }
  if (crew.pending) return;
  if (!w.auto || w.busy || (status !== "drilling" && status !== "stuck")) return;
  const a = abilityOf(ctx.seed, man.id);
  const bucket = Math.floor(w.depthFt / 25);
  const seen = observe(st, w, ctx.now);
  let advice = assess(seen, a, man.temperament, rngUnit(ctx.seed, "judge", w.id, bucket), rngUnit(ctx.seed, "judge2", w.id, bucket));
  if (!advice) return;
  // Step 4: by the foot, fishing and giving a hole up are the contractor's calls and the contractor's money.
  if (byFoot(w) && (advice.kind === "fish" || advice.kind === "abandon" || advice.kind === "stalled")) { contractorDecides(ctx, w, advice.kind); return; }
  const now = circumstances(st, w, ctx.now);
  if (stillDeclined(crew.declined[advice.kind], now, advice.kind)) {
    // A remedy declined does not silence a hole that makes no footage.
    const stall = advice.kind === "stalled" ? null : noFootage(seen, a, man.temperament);
    if (!stall || stillDeclined(crew.declined.stalled, now, "stalled")) return;
    advice = stall;
  }
  // Step 5: on a venture's hole, the operator's calls are the venture's (pipe, depth; by the day, fishing too).
  if (w.client && ventureCalls(advice.kind, w.client.form)) { ventureDecides(ctx, w, advice); return; }
  // Trusted to judge: act within this month's budget, never below the recovery reserve.
  const c = toCalendar(ctx.now), month = c.year * 12 + (c.month - 1);
  if (crew.orders.month !== month) { crew.orders.month = month; crew.orders.spentCents = 0; }
  const within = crew.orders.spentCents + advice.costCents <= crew.orders.budgetCents;
  const reserve = available(st) - advice.costCents >= reserveCents(st);
  const spends = advice.kind === "case" || advice.kind === "fish" || advice.kind === "drive";
  // Setting driven pipe at refusal costs nothing more: trusted, he makes that call himself.
  if (crew.orders.authority === "judgement" && advice.kind === "setdrive") {
    setDrive(ctx, w, false);
    note(ctx, w.id, "acted", `${advice.text} Done, on my own judgement.`);
    return;
  }
  if (crew.orders.authority === "judgement" && spends && within && reserve) {
    try {
      const pipe = PIPE[w.strings.length]?.name ?? "pipe";
      if (advice.kind === "case") caseNow(ctx, w);
      else if (advice.kind === "drive") { buyDriveHead(ctx); driveNow(ctx, w); }
      else fishNow(ctx, w, " (on the driller's judgement)");
      crew.orders.spentCents += advice.costCents;
      note(ctx, w.id, "acted", `${advice.text} Done, on my own judgement.`);
      notice(ctx, `${man.name}: ${advice.kind === "case" ? `ran the ${pipe}` : advice.kind === "drive" ? `began driving the ${pipe}` : "a fishing job"} on his own judgement, about $${Math.ceil(advice.costCents / 100)}.`);
      return;
    } catch (err) {
      if (!(err instanceof CommandRejected)) throw err;
    }
  }
  const why = crew.orders.authority === "judgement" && spends ? (!within ? " That is past this month's allowance, so I'm asking." : !reserve ? " That would leave too little in hand, so I'm asking." : "") : "";
  crew.pending = { id: crew.nextId++, kind: advice.kind, t: ctx.now, wellId: w.id, text: advice.text + why, costCents: advice.costCents };
  note(ctx, w.id, "advice", advice.text);
  ctx.emit({ type: "driller.advice", severity: "notice", interrupt: true, data: { id: crew.pending.id, kind: advice.kind, message: `${man.name}: ${advice.text}${why}` } });
}

/**
 * By the foot, the contractor's driller decides a stuck or stalled hole himself, at the contractor's
 * cost: he fishes while he judges it worth it, and gives the hole up when he does not (a lost hole
 * earns the contractor nothing; the company has paid only its derrick and pipe).
 */
function contractorDecides(ctx: Ctx, w: Well, kind: "fish" | "abandon" | "stalled"): void {
  const man = drillerOf(ctx, w);
  if (kind === "fish") {
    try {
      fishNow(ctx, w, ` (${hiredBy(S(ctx), w)?.name ?? "the contractor"}'s account)`);
      note(ctx, w.id, "acted", "A fishing job, at the contractor's cost: the hole is ours to make by the foot.");
      return;
    } catch (err) {
      if (!(err instanceof CommandRejected)) throw err;
    }
  }
  w.hired!.lost = true;
  finish(ctx, w, "dry", `${man.name} has given the ${w.name} up as lost at ${Math.round(w.depthFt)} ft. Drilled by the foot, the hole is the contractor's loss.`);
}

/** Men looking for work in Beaumont: a fresh handful each month. */
function refreshCandidates(ctx: Ctx): void {
  const st = S(ctx);
  const c = toCalendar(ctx.now), month = c.year * 12 + (c.month - 1);
  if (st.crew.candidatesMonth === month) return;
  st.crew.candidatesMonth = month;
  st.crew.candidates = candidatesFor(ctx.seed, month).filter((d: Driller) => d.id !== st.crew.driller.id);
}

/** The record of the driller in charge of a well: a contractor's driller's is Beaumont's (public), the company's men's the company's. */
function recordOf(st: OperationsState, w: Well): DrillerRecord {
  if (w.hired) return ((st.rush.drillerRecords ??= {})[w.driller] ??= emptyRecord());
  return (st.crew.records[w.driller] ??= emptyRecord());
}

/** The rock at a depth as this well's bailer described it, or null if that depth was never bailed. */
function seatCallAt(st: OperationsState, w: Well, ft: number): string | null {
  for (let i = st.samples.length - 1; i >= 0; i--) {
    const s = st.samples[i]!;
    if (s.wellId === w.id && s.topFt - 2 <= ft && ft <= s.baseFt + 2) return s.call;
  }
  return null;
}

/** The first bail after a string is set shows what it does: the hole bails dry, or it does not. */
function observeStrings(ctx: Ctx, w: Well): void {
  for (const s of w.strings) {
    if (s.observed !== "pending" || s.pulled) continue;
    const sealed = !s.damage && seatSeals(ctx.seed, w.x, w.y, s.seatFt);
    const waterAbove = w.waterFt.some(([top]) => top < s.seatFt);
    s.observed = sealed ? "dry" : waterAbove ? "water" : "sand";
    const rec = recordOf(S(ctx), w);
    if (sealed) rec.dryStrings++;
    else rec.leakyStrings++;
    report(ctx, "casing", sealed
      ? `The hole bails dry above the ${PIPE[s.size]!.name} shoe at ${s.seatFt} ft: the water behind it is shut off.`
      : waterAbove
        ? `Water still comes into the hole past the ${PIPE[s.size]!.name} at ${s.seatFt} ft. The pipe holds the walls up, but it is not shutting off the water.`
        : `Sand is still working in beneath the ${PIPE[s.size]!.name} shoe at ${s.seatFt} ft.`, false);
  }
}

/** Water sands the hole made water in above `payFt` that no sealed string shuts off. */
function openWaterSands(ctx: Ctx, w: Well, payFt: number): number {
  const sealed = w.strings.filter((s) => !s.pulled && !s.damage && seatSeals(ctx.seed, w.x, w.y, s.seatFt));
  return w.waterFt.filter(([, base]) => base <= payFt && !sealed.some((s) => s.seatFt >= base)).length;
}

/** What the company can reckon pulling this hole's casing would cost and fetch: from what it has seen. */
function pullReckoning(st: OperationsState): { wellId: string; costCents: number; valueCents: number } | null {
  const w = latestHole(st);
  if (!w || (w.status !== "dry" && w.status !== "gusher") || w.pullingUntil) return null;
  if (st.production.producers.some((p) => p.wellId === w.id)) return null;
  const left = w.strings.filter((s) => !s.pulled);
  if (!left.length) return null;
  const valueCents = left.reduce((a, s) => a + Math.round(s.costCents * salvageFraction(s)), 0);
  return { wellId: w.id, costCents: pullDays(left) * dayRateCents(st.crew), valueCents };
}

function finish(ctx: Ctx, w: Well, status: "gusher" | "dry", outcome: string): void {
  const st0 = S(ctx);
  // The hole's account is written before the books close on it, and the company keeps it.
  const account = accountOf(st0, w, status === "dry" ? "dry" : outcome.startsWith("OIL") ? "oil" : "gas", outcome);
  st0.notebook.push({ ...account, id: `acct-${w.id}`, t: ctx.now });
  ctx.schedule(ctx.now, "knowledge.account", account as unknown as Json);
  // Step 4: a hired rig is settled against the deposit, and its contractor keeps its own note of the hole.
  if (w.hired) settleHired(ctx, w, status === "dry" && (w.status === "stuck" || !!w.collapse || !!w.hired.lost), { ...account, id: `acct-${w.id}`, t: ctx.now });
  const job = w.client ? st0.client : null;
  const clientLost = !!job && status === "dry" && (w.status === "stuck" || !!w.collapse || !!job.withdrawn);
  const rec = recordOf(S(ctx), w);
  if (status === "gusher" && outcome.startsWith("OIL")) rec.oil++;
  else rec.dry++;
  w.status = status;
  w.outcome = outcome;
  w.busy = null;
  w.feeding = false;
  // Pipe being driven when the hole ends stays where it stands, settled against what was bought.
  if (w.drive) setDrive(ctx, w, false, true);
  // Advice about a hole that has ended is moot: it is withdrawn, not left waiting.
  const crew = S(ctx).crew;
  if (crew.pending?.wellId === w.id) crew.pending = null;
  report(ctx, status, outcome, true);
  if (job) settleClient(ctx, w, status, outcome, clientLost);
  review(ctx);
}

/** Sticking that comes with making hole, as hourly rates of the first rig (base; a hole choked with cuttings) ... */
const STUCK_BASE = 0.0004, STUCK_CHOKED = 0.04;
/** ... and the feet an hour on bottom those rates were set at (measured, step 5.1): they apply per foot drilled. */
const STUCK_FT_PER_HOUR = 4.03;

function drill(ctx: Ctx, w: Well): void {
  const here = rock(ctx, w, w.depthFt + 0.5);
  // The driller (if delegated) works the temper screw by his own feel and habits.
  if (w.auto) {
    const h = habits(ctx, w);
    let want = w.depthFt + h.lead + (ctx.random("rig:auto") - 0.5) * h.spread;
    // Now and then even a good man lets the line run slack for a spell.
    if (ctx.random("rig:lapse") < h.lapse) want += 4;
    w.reachFt = Math.min(w.reachFt + FEED_RATE * H, Math.max(w.reachFt, want));
    if (w.fillFt > h.bailAt) return startOp(ctx, w, "bail");
    if (w.sharp < h.dressAt) return startOp(ctx, w, "dress");
  } else if (w.feeding) w.reachFt += FEED_RATE * H;

  const slack = w.reachFt - w.depthFt;
  w.contact = contactFor(slack);
  if (w.auto) recordOf(S(ctx), w).ticks++;
  const rop = (ROP[here.lithology] * ROP_SCALE * (0.25 + 0.75 * w.sharp) * w.contact) / (1 + w.fillFt / 5);
  // The bit cannot cut below where the line lets it fall.
  const cut = Math.max(0, Math.min(rop * H, w.reachFt + 0.6 - w.depthFt));
  w.rop = cut / H;
  w.depthFt += cut;
  if (w.auto) recordOf(S(ctx), w).feet += cut;
  w.fillFt += cut * CUTTINGS_PER_FT;
  w.sharp = Math.max(0, w.sharp - cut * WEAR[here.lithology]);
  if ((here.lithology === "sand" || here.lithology === "gravel") && w.depthFt > w.casedFt) w.openSandFt += cut;
  // The crew sees water rise in the hole wherever it is drilled through a water sand.
  noteWater(w, here, cut);
  // Uncased sand heaves into the hole, and so does sand working in under a shoe seated in sand.
  // Running sand flows in besides, as fast as it is bailed where it is strong.
  const loose = w.openSandFt + w.leakFt;
  const run = openRunning(ctx.seed, w.x, w.y, w.casedFt, w.depthFt);
  const inflow = run.peak > 0.2 ? RUN_INFLOW * run.peak * Math.min(1.5, run.ft / 60) : 0;
  w.fillFt += ((loose / 60) * 0.7 + inflow) * H;
  w.sandInFt = (w.sandInFt ?? 0) + ((loose / 60) * 0.7 + inflow) * H;

  // Stuck tools: slack line, heaving sand, a hole full of cuttings; running sand buries them.
  // Step 5.2 P0: the risk that comes with making hole (the tools working on bottom, a hole choked with
  // cuttings) goes by the foot drilled, at the per-foot risk the engine had before the pace was
  // calibrated (its hourly rates over 4.03 ft an hour on bottom); the risk that comes with time goes by
  // the hour: too much slack line while it lasts, and open or running sand caving on the tools.
  const perFoot = (STUCK_BASE + (w.fillFt > 10 ? STUCK_CHOKED : 0)) / STUCK_FT_PER_HOUR;
  const perHour = 0.05 * Math.max(0, slack - SWEET_FT - 1) + 0.004 * (loose / 40) + (inflow > 0 ? 0.008 * inflow + 0.004 * Math.max(0, w.fillFt - 10) : 0);
  if (ctx.random("rig:stuck") < perFoot * cut + perHour * H) {
    w.status = "stuck";
    w.feeding = false;
    recordOf(S(ctx), w).stuck++;
    // Step 5.2 P1: with the driller on the rig his counsel (or, on his own judgement, his fishing) follows at
    // once and is the decision; the clock stops for that, not twice. By hand, it stops here.
    report(ctx, "stuck", `The tools are stuck at ${Math.round(w.depthFt)} ft${slack > SWEET_FT + 1 ? ": too much slack in the line" : loose > 40 ? ": the sand has caved in on them" : ""}.`, !w.auto);
    return;
  }
  const atBit = rock(ctx, w, w.depthFt);
  if (atBit.fluid === "oil" || atBit.fluid === "gas") {
    finish(ctx, w, "gusher", atBit.fluid === "oil" ? `OIL. The ${w.name} came in at ${Math.round(w.depthFt)} ft and is flowing over the crown block.` : `GAS. The ${w.name} blew in a gas sand at ${Math.round(w.depthFt)} ft. Where there is gas, there may be oil.`);
    return;
  }
  if (w.depthFt >= MAX_DEPTH_FT) finish(ctx, w, "dry", `The ${w.name} reached ${MAX_DEPTH_FT} ft, as deep as these tools will go. A dry hole.`);
}

function startOp(ctx: Ctx, w: Well, op: Operation): void {
  w.busy = { op, until: ctx.now + Math.round(opMinutes(op, w.depthFt)) };
  w.feeding = false;
}

function complete(ctx: Ctx, w: Well, op: Operation): void {
  w.busy = null;
  switch (op) {
    case "rigup":
      w.status = "drilling";
      // Step 5.2 P1: it stops the clock only when someone must take the controls (with the driller on, he starts).
      report(ctx, "rigged", w.auto ? `The derrick is up over the ${w.name}. The driller is making hole.` : `The derrick is up over the ${w.name}. Take the controls, or let the driller work.`, !w.auto);
      return;
    case "bail": return bail(ctx, w);
    case "repair":
      report(ctx, "repaired", "The rig is running again.", false);
      return;
    case "dress":
      w.sharp = 1;
      w.reachFt = w.depthFt + 1;
      report(ctx, "dressed", "The bit is dressed and back on bottom.", false);
      return;
    case "case": {
      const st = S(ctx);
      const size = w.strings.length;
      // The hole is bailed clean before pipe goes in, so the crew always sees what the shoe sits on.
      if (w.depthFt - w.lastBailFt >= 1) bail(ctx, w);
      // Let-down pipe hangs where running sand has closed the hole: it goes no further.
      const run = openRunning(ctx.seed, w.x, w.y, w.casedFt, w.depthFt);
      const hung = run.top !== null && run.top < w.depthFt - 5;
      const seatFt = hung ? Math.min(Math.round(w.depthFt), Math.round(run.top! + 2 + ctx.random("rig:hang") * 8)) : Math.round(w.depthFt);
      const cost = stringCostCents(size, seatFt);
      const seatCall = seatCallAt(st, w, seatFt);
      payFor(ctx, w, "pipe", `Ran the ${PIPE[size]!.name} casing to ${seatFt} ft in the ${w.name}${hung ? ", where it hung up" : seatCall ? `, landed in ${seatCall.split(",")[0]}` : ""}`, cost);
      w.strings.push({ size, seatFt, costCents: cost, setAt: ctx.now, seatCall, observed: "pending", pulled: false, ...(hung ? { hung: true } : {}) });
      w.noHole = null;
      recordOf(st, w).strings++;
      // Mechanical: the pipe holds up every wall above its shoe. Hydraulic: only a seal stops the leak beneath.
      w.casedFt = seatFt;
      w.openSandFt = hung ? Math.max(0, w.depthFt - seatFt) : 0;
      w.leakFt = seatSeals(ctx.seed, w.x, w.y, seatFt) ? 0 : LEAK_FT;
      w.reachFt = w.depthFt + 1;
      // What the bailer showed before the pipe went in no longer describes the hole.
      if (!hung) w.lastInflow = 0;
      report(ctx, "cased", hung
        ? `The ${PIPE[size]!.name} hung up at ${seatFt} ft and would go no further: the sand has closed in on the hole below. It is set there.`
        : `The ${PIPE[size]!.name} is set to ${seatFt} ft. The next bail will show whether it shuts off the water.`, hung);
      return;
    }
    case "drive": {
      // The drive pipe is let down to where it stands (bottom, or where running sand has closed the hole), and the maul goes on it.
      const run = openRunning(ctx.seed, w.x, w.y, w.casedFt, w.depthFt);
      const stand = run.top !== null && run.top < w.depthFt - 5 ? Math.min(Math.round(w.depthFt), Math.round(run.top + 2 + ctx.random("rig:hang") * 8)) : Math.round(w.depthFt);
      // The pipe is bought for about 100 ft of driving below where it stands; what is not used goes back.
      const size = w.strings.length;
      const paid = drivePipeCents(size, stand + DRIVE_ALLOWANCE_FT);
      payFor(ctx, w, "pipe", `Drive pipe and shoe for the ${PIPE[size]!.name} in the ${w.name}, to ${stand + DRIVE_ALLOWANCE_FT} ft`, paid);
      w.drive = { size, startFt: stand, shoeFt: stand, drivenFt: 0, log: [{ t: ctx.now, ft: stand }], refused: false, pounding: false, paidCents: paid };
      w.fillFt = 0;
      report(ctx, "driving", `The ${PIPE[w.drive.size]!.name} drive pipe is down to ${stand} ft${stand < w.depthFt - 5 ? ", where it hangs in the sand" : ""}, with the shoe on. The maul is on it.`, false);
      return;
    }
    case "swage": {
      const st = S(ctx);
      const c = w.collapse!;
      const a = abilityOf(ctx.seed, drillerOf(ctx, w).id);
      // How badly it is crushed is the ground's and the blow's doing (hidden); past a point nothing opens it.
      const sev = collapseSeverity(ctx.seed, w.id, c.atFt, runningAt(ctx.seed, w.x, w.y, c.atFt));
      const chance = sev >= 0.75 ? 0 : (1 - sev / 0.75) ** 0.6 * (0.45 + 0.5 * a.feel) * (1 - c.atFt / 3000) * (st.tools.driveHead ? 1 : 0.75) * 0.6 ** c.attempts;
      c.attempts++;
      if (rngUnit(ctx.seed, "swage", w.id, c.attempts) < chance) {
        w.status = "drilling";
        w.collapse = null;
        w.depthFt = c.atFt;
        w.lastBailFt = c.atFt;
        w.reachFt = c.atFt + 1;
        w.casedFt = c.atFt;
        w.openSandFt = 0;
        w.leakFt = LEAK_FT * 1.5;
        w.fillFt = 0;
        report(ctx, "swaged", `The swage has opened the crushed pipe at about ${c.atFt} ft. The hole below it is lost, but drilling can go on down inside the old pipe${w.strings.length < MAX_STRINGS ? `, with the ${PIPE[w.strings.length]!.name} next` : ", in open hole"}.`, true);
      } else {
        report(ctx, "swagefail", c.attempts >= DRIVE.swageAttempts ? "The swage would not open it, and there is nothing left in the hole to take hold of. The hole is lost." : "The swage would not open the crushed pipe. It is still shut.", true);
      }
      return;
    }
    case "fish":
      if (ctx.random("rig:fish") < 0.6) {
        w.status = "drilling";
        w.reachFt = w.depthFt + 1;
        w.fillFt = Math.max(0, w.fillFt - 4);
        // Step 5.2 P1: news, not a decision, when the driller has the rig (he drills on); a call to the controls otherwise.
        report(ctx, "fished", "The jars broke them loose. The tools are free.", !w.auto);
      } else report(ctx, "fishfail", "The fishing job failed. The tools are still fast in the hole.", !w.auto);
      return;
  }
}

/** A contract job ends: the operator pays, and the rig is the company's own again. */
function contractDue(ctx: Ctx): void {
  const st = S(ctx);
  if (!st.contract || ctx.now < st.contract.until) return;
  st.contract = null;
  receive(st.ledger, ctx.now, "operating", "Contract drilling for another operator, paid", "wages", dollarsToCents(CONTRACT_PAY));
  ctx.emit({ type: "company.notice", severity: "notice", interrupt: true, data: { message: `The contract is done: the operator paid $${CONTRACT_PAY}, and the rig is back.` } });
}

/** The company's position, for recovery and advice. Public information only. */
export function positionOf(st: OperationsState, seed: string, now: number): Position {
  const debt = debtCents(st.ledger);
  const w = latestHole(st);
  const active = !!activeHole(st);
  return {
    cashCents: available(st),
    creditRoomCents: Math.max(0, creditLimitCents(st.bank, st.production, oilPriceCents(now)) - debt),
    creditRoomWithRigCents: Math.max(0, creditLimitCents({ ...st.bank, rigOwned: true, rigBookCents: dollarsToCents(USED_RIG_PRICE) }, st.production, oilPriceCents(now)) - debt),
    rigOwned: st.bank.rigOwned,
    producers: st.production.producers.length,
    wellActive: active,
    uncappedOil: !!w && w.status === "gusher" && !!w.outcome?.startsWith("OIL") && !st.production.producers.some((p) => p.wellId === w.id),
    contractUntil: (() => { const j = rigJob(st); return j.kind === "contract" ? j.until : null; })(),
    heldLeases: st.leases.leases.filter((l) => l.status === "active" && l.expiresAt > now).map((l) => l.surveyId),
    pull: pullReckoning(st),
    cheapestLease: () => {
      const print = printedMap(seed), nw = news(st);
      let best: { surveyId: string; cents: number } | null = null;
      for (const s of ALL_SURVEYS) {
        if (rivalHolder(st.rush, s.id, now)) continue;
        const t = askingTerms(s, print, nw);
        if (!best || t.askingCents < best.cents) best = { surveyId: s.id, cents: t.askingCents };
      }
      return best;
    },
    derrickCents: dollarsToCents(COSTS.rigUp),
    dayCents: dayRateCents(st.crew),
    contractorsInCounty: (st.rush.contractors?.length ?? 0) > 0,
    waitingForRig: (st.rush.waiting ?? []).some((v) => !!v.company),
  };
}

/** If the company has no way forward left, the campaign ends here, and says so. */
function review(ctx: Ctx): void {
  const st = S(ctx);
  if (st.outcome.endedAt !== null) return;
  if (recoveryPaths(positionOf(st, ctx.seed, ctx.now)).length > 0) return;
  st.outcome.endedAt = ctx.now;
  st.outcome.ended = "bankrupt";
  ctx.emit({ type: "company.concluded", severity: "critical", interrupt: true, data: { message: "The company is finished: no oil, no money, and no credit left to try again." } });
}

/** Month end, bank: a lien takes oil revenue first; then the month's interest is charged. */
function settleBank(ctx: Ctx, month: string, oilNetCents: number): void {
  const st = S(ctx);
  if (st.bank.lien && oilNetCents > 0 && debtCents(st.ledger) > 0) {
    const take = Math.min(oilNetCents, debtCents(st.ledger), Math.max(0, cashCents(st.ledger) - accruedCents(st)));
    if (take > 0) pay(st.ledger, ctx.now, "bank", `Oil revenue taken by the bank under its lien, ${month}`, "loan", take);
    if (debtCents(st.ledger) === 0) { st.bank.lien = false; notice(ctx, "The bank's lien is lifted: the loan is clear."); }
  }
  const interest = Math.floor(st.bank.accrued / ACCRUAL_UNITS);
  st.bank.accrued -= interest * ACCRUAL_UNITS;
  if (interest <= 0) return;
  if (available(st) >= interest) {
    pay(st.ledger, ctx.now, "bank", `Interest to the bank, ${month}, at ${RATE_PERCENT}% a year`, "interest", interest);
    st.bank.strikes = 0;
    return;
  }
  // Unpaid: the interest is added to the loan, and the bank counts it against the company.
  post(st.ledger, ctx.now, "bank", `Interest unpaid, ${month}: added to the loan`, [{ account: "interest", cents: interest }, { account: "loan", cents: -interest }]);
  st.bank.strikes++;
  if (st.bank.strikes >= STRIKES_TO_FORECLOSE) foreclose(ctx);
  else ctx.emit({ type: "company.notice", severity: "warning", interrupt: true, data: { message: `The bank warns: ${month}'s interest went unpaid. Another month unpaid and it will foreclose on the rig.` } });
}

/**
 * The rig leaves the company, sold for what a used outfit fetches in Beaumont. `toLoanCents` of
 * the proceeds go to the bank first, the rest to cash, and the part of its book value the sale
 * does not recover is a loss against the company's capital.
 */
function disposeOfRig(st: OperationsState, t: number, category: "bank" | "equipment", memo: string, toLoanCents: number): void {
  const book = st.bank.rigBookCents, proceeds = dollarsToCents(RIG_RESALE);
  const lines: { account: "loan" | "cash" | "equipment" | "equity"; cents: number }[] = [];
  if (toLoanCents > 0) lines.push({ account: "loan", cents: toLoanCents });
  if (proceeds - toLoanCents !== 0) lines.push({ account: "cash", cents: proceeds - toLoanCents });
  lines.push({ account: "equipment", cents: -book });
  if (book - proceeds !== 0) lines.push({ account: "equity", cents: book - proceeds });
  post(st.ledger, t, category, memo, lines);
  st.bank.rigOwned = false;
  st.bank.rigBookCents = 0;
}

/** The bank takes the rig and sells it. The company keeps its land and wells; the way back stays open. */
function foreclose(ctx: Ctx): void {
  const st = S(ctx);
  const job = rigJob(st);
  const w = job.kind === "own" ? activeHole(st) : job.kind === "client" ? clientHole(st) : null;
  if (w) {
    if (w.client && st.client) st.client.withdrawn = true;
    flushRigTime(ctx, ctx.now);
    finish(ctx, w, "dry", `The bank has seized the rig. The ${w.name} is abandoned at ${Math.round(w.depthFt)} ft.`);
  }
  // The bank sells the rig for what a used outfit fetches; the proceeds go against the loan,
  // any surplus to the company, and the rest of its book value is lost.
  const owed = debtCents(st.ledger);
  const hadRig = st.bank.rigOwned;
  if (hadRig) disposeOfRig(st, ctx.now, "bank", `Rig seized by the bank and sold for $${RIG_RESALE}`, Math.min(dollarsToCents(RIG_RESALE), owed));
  st.bank.strikes = 0;
  st.bank.lien = debtCents(st.ledger) > 0;
  const surplus = hadRig ? Math.max(0, dollarsToCents(RIG_RESALE) - owed) : 0;
  const sold = hadRig ? `The bank has foreclosed, taken the rig and sold it for $${RIG_RESALE}. ` : "The bank has foreclosed. ";
  ctx.emit({ type: "company.notice", severity: "critical", interrupt: true, data: { message: sold + (st.bank.lien ? "It will take oil revenue until the loan is clear. Your land is still yours." : `The loan is clear${surplus > 0 ? `, and $${(surplus / 100).toFixed(2)} left over was paid to the company` : ""}. Your land is still yours.`) } });
}

/**
 * Nobody may lose the company to a rig left standing. An idle rig (no hole made and nobody on
 * the line, or stuck tools left waiting) stops the clock every three hours, and the company is
 * warned once a well when only a few days of rig time are left.
 */
/** Step 5.2 P1: the crew holds at the depth the company set. */
const holding = (w: Well) => w.stopAtFt != null && w.depthFt >= w.stopAtFt && w.status === "drilling";

/** Step 5.2 P1: the driller's reckoning for a hole of the company's own (not hired, not a venture's), from what the company knows. */
export function reckoningFor(st: OperationsState, now: number): Reckoning | null {
  const w = activeHole(st);
  if (!w || w.hired || w.client || (w.status !== "drilling" && w.status !== "rigging" && w.status !== "stuck")) return null;
  const rigging = w.status === "rigging";
  const r = readSpot(st.notebook, w.x, w.y);
  const size = w.strings.length;
  return reckon({
    depthFt: w.depthFt,
    drillingDays: rigging ? 0 : Math.max(0, (now - w.spudAt) / MINUTES_PER_DAY - RIGUP_DAYS),
    rigUpDaysLeft: rigging && w.busy ? Math.max(0, (w.busy.until - now) / MINUTES_PER_DAY) : 0,
    stopAtFt: w.stopAtFt ?? null,
    expect: r.expect ? { lo: r.expect.rockFt[0], hi: r.expect.rockFt[1] } : null,
    dayCents: dayRateCents(st.crew),
    cashCents: available(st),
    creditCents: Math.max(0, creditLimitCents(st.bank, st.production, oilPriceCents(now)) - debtCents(st.ledger)),
    pipe: { set: size, left: MAX_STRINGS - size, openSandFt: w.openSandFt, nextName: size < MAX_STRINGS ? PIPE[size]!.name : null, centsPerFt: (k: number) => (k < MAX_STRINGS ? stringCostCents(k, 1) : 0) },
    fishing: { jobs: w.fishCount, centsEach: dollarsToCents(COSTS.fishing) },
  });
}

/** Step 5.2 P1: said once when the money first reckons short of the target, and again only after it no longer does. */
function reckonMoney(ctx: Ctx, w: Well): void {
  if (ctx.now % 60 !== 0) return;
  const st = S(ctx);
  const r = reckoningFor(st, ctx.now);
  if (!r || !r.target || w.status !== "drilling") return;
  if (!r.short) { w.shortWarned = false; return; }
  if (w.shortWarned) return;
  w.shortWarned = true;
  const ft = (n: number) => Math.round(n).toLocaleString("en-US");
  const goal = r.target.kind === "set" ? `${ft(r.target.loFt)} ft, where you set the hole to stop` : `the rock looked for at ${ft(r.target.loFt)}–${ft(r.target.hiFt)} ft`;
  report(ctx, "reckoning", `${drillerOf(ctx, w).name}: "At this pace, about ${Math.round(r.paceFtDay)} ft a day, ${goal} is ${Math.ceil(r.daysLo!)}${r.daysHi !== r.daysLo ? `–${Math.ceil(r.daysHi!)}` : ""} days off, about ${usd(r.costLoCents!)}${r.costHiCents !== r.costLoCents ? `–${usd(r.costHiCents!)}` : ""} more. The money in hand and the bank's room last about ${Math.floor(r.runwayDays)} days, some ${ft(r.runwayFt)} ft deeper. It runs short. Drill on and hope the reading is generous, set a depth to stop at, or plug it and keep the rest."`, true);
}

function guard(ctx: Ctx, w: Well, before: number): void {
  const st = S(ctx);
  const status = w.status as Well["status"];
  if (status === "gusher" || status === "dry") return;
  // Step 5 (D5): by the day, a venture's stuck hole is the venture's to fish while its money lasts, at once; then it gives it up.
  if (w.client?.form === "day" && status === "stuck" && !w.busy) {
    const op = st.client!.operator;
    try { fishNow(ctx, w, ` (${op}'s account)`); note(ctx, w.id, "acted", `A fishing job, at ${op}'s cost: by the day, it pays while its money lasts.`); }
    catch (err) {
      if (!(err instanceof CommandRejected)) throw err;
      finish(ctx, w, "dry", `${cap1(op)} has not the money for another fishing job, and gives the ${w.name} up at ${Math.round(w.depthFt)} ft.`);
    }
    return;
  }
  // Step 4: a hired rig's crew works on its own; by the foot its time is the contractor's, by the day the deposit's.
  if (w.hired) {
    const idle = !w.busy && status === "stuck";
    w.idleTicks = idle && !byFoot(w) ? w.idleTicks + 1 : 0;
    if (idle && !byFoot(w) && w.idleTicks % IDLE_WARN_TICKS === 0) {
      const hours = Math.round((w.idleTicks * TICK_MINUTES) / 60);
      report(ctx, "idle", `The tools are still stuck in the ${w.name} and ${drillerOf(ctx, w).name}'s crew is waiting (${hours} h). By the day, the time is the company's at ${usd(CONTRACT.dayRateCents)} a day: fish for them or abandon the hole.${standingCounsel(ctx, w)}`, true);
    }
    return;
  }
  const idle = !w.busy && ((status === "drilling" && ((!w.auto && !w.feeding) || holding(w)) && w.depthFt - before < 1e-9) || status === "stuck");
  w.idleTicks = idle ? w.idleTicks + 1 : 0;
  if (idle && w.idleTicks % IDLE_WARN_TICKS === 0) {
    const hours = Math.round((w.idleTicks * TICK_MINUTES) / 60);
    // While the tools stay fast, the driller's counsel stands in the message: it is never lost to silence.
    const counsel = status === "stuck" ? standingCounsel(ctx, w) : "";
    report(ctx, "idle", status === "stuck"
      ? `The tools are still stuck in the ${w.name} and the crew is waiting (${hours} h). Rig time runs on at ${usd(dayRateCents(st.crew))} a day: fish for them or abandon the hole.${counsel}`
      : holding(w) ? `The crew is holding the ${w.name} at ${Math.round(w.depthFt)} ft, as you said (${hours} h). Rig time runs on at ${usd(dayRateCents(st.crew))} a day: drill on, or plug the hole.`
      : `Nobody is working the line on the ${w.name} (${hours} h). Rig time runs on at ${usd(dayRateCents(st.crew))} a day: take the controls, or let the driller work.`, true);
  }
  const days = available(st) / dayRateCents(st.crew);
  if (!w.lowFundsWarned && status !== "rigging" && days < LOW_FUNDS_DAYS) {
    w.lowFundsWarned = true;
    const room = creditLimitCents(st.bank, st.production, oilPriceCents(ctx.now)) - debtCents(st.ledger);
    report(ctx, "lowfunds", room >= BORROW_STEP_CENTS
      ? `Money for less than ${LOW_FUNDS_DAYS} more days of rig time. Borrow from the bank to keep drilling, or plan to stop.`
      : `Money for less than ${LOW_FUNDS_DAYS} more days of rig time, and the bank will lend no more. Decide whether to stop.`, true);
  }
}

/** A day as the books write it: "17 January 1891". */
const formatDay = (t: number) => { const c = toCalendar(t); return `${c.day} ${MONTHS[c.month - 1]} ${c.year}`; };

/** One day's oil from every capped well. */
function produceDay(ctx: Ctx): void {
  const st = S(ctx);
  if (st.field.taps.length === 0) return;
  // The field's hauling is made with its first well (a world without oil carries none).
  const h = (st.haul ??= newHaulState());
  if (h.contract && ctx.now >= h.contract.until) {
    h.contract = null;
    notice(ctx, "The standing teamster contract has run its year. The field's teams now haul at the going rate, and you may pinch in or shut in your wells as you choose.");
  }
  if (h.contract) { produceDayUnderContract(ctx, h.contract.centsPerBbl); return; }
  for (const l of h.lines ?? []) {
    if (l.opened || l.takenUpAt !== null || ctx.now < l.openAt) continue;
    l.opened = true;
    const reach = st.production.producers.filter((p) => lineFor([l], p.x, p.y)).map((p) => `the ${p.name}`);
    notice(ctx, `${cap1(l.name)}'s line is open, at ${Math.round(lineCentsPerBbl(l))}¢ a barrel to the cars, 3% for sediment and 1¢ a barrel a month in its tanks.${reach.length ? ` ${cap1(reach.join(" and "))} ${reach.length > 1 ? "are" : "is"} within its reach and will run oil to it, unless you send it by the teams.` : " None of the company's wells is within its reach."}`);
  }
  produceDayMarket(ctx, h);
}

/** The old terms, exactly as before M10: every well hauled up to 150 bbl a day, at a flat rate. */
function produceDayUnderContract(ctx: Ctx, centsPerBbl: number): void {
  const st = S(ctx);
  // Every open well on the field draws on its tank together; the company sees only its own barrels.
  const flows = drawDay(st.field);
  // Other operators' oil goes to the same railhead: Beaumont's shipments are public.
  for (const w of st.rush.wells) if (w.status === "oil") st.rush.monthOthersBbl += flows[w.id] ?? 0;
  for (const p of st.production.producers) {
    const flow = flows[p.wellId] ?? 0;
    // Water from sands never shut off comes up with the oil and is let run to the pit.
    const bbl = Math.floor(flow * (1 - p.waterCut));
    if (p.cumBbl === 0 && p.lastDayBbl === 0) p.firstDayBbl = bbl;
    p.lastDayBbl = bbl;
    p.cumBbl += bbl;
    p.monthBbl += bbl;
    p.monthHaulCents = (p.monthHaulCents ?? 0) + bbl * centsPerBbl;
  }
}

/**
 * The going rate: every well asks the teams for what it is let flow (open, or as the company has
 * pinched it); when the teams are short each gets the same share of what it asked, and the rest
 * stays in the ground. Oil only is hauled: water runs to the pit at the well.
 */
function produceDayMarket(ctx: Ctx, h: HaulState): void {
  const st = S(ctx);
  const byId = new Map(st.production.producers.map((p) => [p.wellId, p] as const));
  const rivals = new Map(st.rush.wells.map((w) => [w.id, w] as const));
  type Ask = { wellId: string; open: number; let: number; oilShare: number; perBbl: number; x: number; y: number; dear: boolean; line: GatheringLine | null; lineOil: number; teamAsk: number };
  const asks: Ask[] = [];
  // The going rate is known in the morning: yesterday's.
  const factor = h.last.factor, price = oilPriceCents(ctx.now);
  const lines = (h.lines ?? []).filter((l) => lineOpen(l, ctx.now));
  // M10b: oil goes to a purchaser's line first where one reaches the well (the company may send a well's by the teams
  // instead); each line carries what its capacity allows, shared in proportion; the rest may go by the teams.
  const lineAsk = new Map<string, number>();
  for (const tap of st.field.taps) {
    const p = byId.get(tap.wellId), r = rivals.get(tap.wellId);
    const at = p ?? r;
    if (!at) continue;
    const open = potentialToday(st.field, tap);
    const line = lines.length && !(p && h.byTeams?.[tap.wellId]) ? lineFor(lines, at.x, at.y) : null;
    const teamsDear = !worthHauling(baseRateCents(at.x, at.y) * factor, price);
    const lineDear = !line || !worthHauling(lineCentsPerBbl(line) + LINE.sediment * price, price);
    const dear = teamsDear && lineDear;
    const setting = dear ? 0 : p ? Math.max(0, Math.min(1, h.choke[tap.wellId] ?? 1)) : 1;
    const oilShare = 1 - (p?.waterCut ?? 0);
    const want = open * setting * oilShare;
    const viaLine = line && !lineDear ? line : null;
    if (viaLine) lineAsk.set(viaLine.id, (lineAsk.get(viaLine.id) ?? 0) + want);
    asks.push({ wellId: tap.wellId, open, let: open * setting, oilShare, perBbl: teamDaysPerBbl(at.x, at.y), x: at.x, y: at.y, dear, line: viaLine, lineOil: 0, teamAsk: 0 });
  }
  let need = 0;
  for (const a of asks) {
    const want = a.let * a.oilShare;
    if (a.line) {
      const asked = lineAsk.get(a.line.id)!;
      a.lineOil = asked > LINE.capacityBbl ? (want * LINE.capacityBbl) / asked : want;
    }
    // What the line cannot take goes to the teams, if they are worth paying from here.
    const teamsDear = !worthHauling(baseRateCents(a.x, a.y) * factor, price);
    a.teamAsk = teamsDear ? 0 : want - a.lineOil;
    need += a.teamAsk * a.perBbl;
  }
  const share = haulShare(need, h.teams);
  // Fluid asked of each tank. With no line, exactly as M10a asked it (so a field without a line plays as M10a did).
  const wantFluid = Object.fromEntries(asks.map((a) => [a.wellId, a.oilShare <= 0 ? 0 : a.lineOil === 0 ? (a.teamAsk === 0 ? 0 : a.let * share) : (a.lineOil + a.teamAsk * share) / a.oilShare]));
  const flows = drawWanted(st.field, wantFluid);
  for (const w of st.rush.wells) if (w.status === "oil") st.rush.monthOthersBbl += flows[w.id] ?? 0;
  const shipped = (h.monthShipped ??= {});
  const day = toCalendar(ctx.now).day, held = Math.max(0, 30 - day) / 30;
  for (const a of asks) {
    const fluid = flows[a.wellId] ?? 0;
    // Whatever a tank could not give is short on both routes alike.
    const k = wantFluid[a.wellId]! > 0 ? fluid / wantFluid[a.wellId]! : 0;
    const oil = Math.floor(fluid * a.oilShare);
    const lineBbl = Math.min(oil, Math.floor(a.lineOil * k));
    const teamBbl = oil - lineBbl;
    if (a.line) a.line.monthRunsBbl += lineBbl;
    if (oil > 0) shipped[a.wellId] = (shipped[a.wellId] ?? 0) + oil;
    const p = byId.get(a.wellId);
    if (!p) continue;
    const sediment = Math.round(lineBbl * LINE.sediment);
    const bbl = oil - sediment;
    const open = Math.floor(a.open * a.oilShare);
    const rate = Math.round(baseRateCents(a.x, a.y) * factor);
    if (p.cumBbl === 0 && p.lastDayBbl === 0) p.firstDayBbl = bbl;
    p.lastDayBbl = bbl;
    p.cumBbl += bbl;
    p.monthBbl += bbl;
    p.lastPotentialBbl = open;
    p.lastMadeBbl = oil;
    p.lastRateCents = rate;
    // Held back by the company's own setting; what neither the line nor the teams could carry, or would not at a price worth paying, is "short".
    const choked = a.dear ? 0 : Math.floor((a.open - a.let) * a.oilShare);
    p.monthPotentialBbl = (p.monthPotentialBbl ?? 0) + open;
    p.monthChokedBbl = (p.monthChokedBbl ?? 0) + choked;
    p.monthShortBbl = (p.monthShortBbl ?? 0) + Math.max(0, open - choked - oil);
    p.monthHaulCents = (p.monthHaulCents ?? 0) + teamBbl * rate;
    if (a.line) {
      p.monthLineBbl = (p.monthLineBbl ?? 0) + lineBbl;
      // Tariff and loading, and storage in the purchaser's tanks from today to the month's sale.
      p.monthLineCents = (p.monthLineCents ?? 0) + Math.round(lineBbl * (lineCentsPerBbl(a.line) + LINE.storageCentsMonth * held));
      p.monthSedimentBbl = (p.monthSedimentBbl ?? 0) + sediment;
    }
  }
  h.last = { needTeamDays: need, teams: h.teams, share, factor: nextFactor(factor, need, h.teams) };
  h.teams = nextTeams(h.teams, need);
}

/**
 * M10b, at each month's end: the purchasers look at the field. A line whose runs no longer pay its
 * keep is taken up after a few such months; a field shipping enough for long enough, beyond any
 * line's reach, gets one, laid from the heart of its shipments to the railroad. Their reasons are
 * their own: the field's public shipments and the line's cost (company/purchaser.ts).
 */
function purchaserMonth(ctx: Ctx): void {
  const st = S(ctx);
  const h = st.haul;
  if (!h) return;
  const shipped = h.monthShipped ?? {};
  h.monthShipped = {};
  for (const l of h.lines ?? []) {
    if (l.takenUpAt !== null) continue;
    l.lastMonthRunsBbl = l.monthRunsBbl;
    l.monthRunsBbl = 0;
    if (ctx.now < l.openAt) continue;
    l.slowMonths = l.lastMonthRunsBbl < LINE.upkeepBblMonth ? l.slowMonths + 1 : 0;
    if (l.slowMonths >= LINE.slowMonthsToTakeUp) {
      l.takenUpAt = ctx.now;
      tellNews(ctx, { event: "line", wellId: null, operator: null, surveyId: null, x: l.x, y: l.y, depthFt: null, bbl: l.lastMonthRunsBbl, text: `${cap1(l.name)} is taking up its line: the field's runs no longer pay its keep. Its wells go back to the teams.` });
    }
  }
  // While a pre-M10 save's standing contract runs, the field plays as it did: no purchaser comes.
  if (h.contract || h.noLines) return;
  // Every producing well, anyone's, with where it is and what it shipped; those already within a line's reach are served.
  const at = new Map<string, { x: number; y: number }>([...st.production.producers.map((p) => [p.wellId, { x: p.x, y: p.y }] as const), ...st.rush.wells.map((w) => [w.id, { x: w.x, y: w.y }] as const)]);
  const wells = Object.entries(shipped).map(([id, bbl]) => ({ ...at.get(id)!, bbl })).filter((w) => w.x !== undefined && w.bbl > 0 && !lineFor(h.lines, w.x, w.y));
  if (!wells.length) { h.candidate = null; return; }
  // The field around the best-shipping well: its wells within a line's reach, and the heart of their shipments.
  const top = wells.reduce((a, b) => (b.bbl > a.bbl ? b : a));
  const field = wells.filter((w) => Math.hypot(w.x - top.x, w.y - top.y) <= LINE.reachKm);
  const total = field.reduce((a, w) => a + w.bbl, 0);
  const cx = field.reduce((a, w) => a + w.x * w.bbl, 0) / total, cy = field.reduce((a, w) => a + w.y * w.bbl, 0) / total;
  const judged = worthALine(total / 30, cx, cy);
  if (!judged.worth) { h.candidate = null; return; }
  const months = h.candidate && Math.hypot(h.candidate.x - cx, h.candidate.y - cy) <= 1 ? h.candidate.months + 1 : 1;
  h.candidate = { x: cx, y: cy, months };
  if (months < LINE.provenMonths) return;
  const n = (h.nextLine ?? 1);
  h.nextLine = n + 1;
  const name = PURCHASERS[Math.floor(ctx.random("purchaser:name") * PURCHASERS.length)]!;
  const rail = railPoint(cx, cy);
  const openAt = ctx.now + Math.round((LINE.layDays + LINE.layDaysPerMile * judged.miles) * MINUTES_PER_DAY);
  const line: GatheringLine = { id: `line-${n}`, name, x: cx, y: cy, railX: rail.x, railY: rail.y, miles: judged.miles, laidAt: ctx.now, openAt, takenUpAt: null, costDollars: judged.costDollars, monthRunsBbl: 0, lastMonthRunsBbl: 0, slowMonths: 0 };
  (h.lines ??= []).push(line);
  h.candidate = null;
  tellNews(ctx, { event: "line", wellId: null, operator: null, surveyId: null, x: cx, y: cy, depthFt: null, bbl: Math.round(total), text: `${cap1(name)} is laying a gathering line from the field to the railroad, ${judged.miles.toFixed(1)} miles, about $${judged.costDollars.toLocaleString("en-US")}. It will take oil from wells within its reach from ${formatDay(openAt)}, at ${Math.round(lineCentsPerBbl(line))}¢ a barrel to the cars and 3% for sediment.` });
  notice(ctx, `${cap1(name)} is laying a gathering line from the field to the railroad. It will take oil from ${formatDay(openAt)}.`);
}

/** Month end. Oil: sold at the railhead, hauling and royalty paid, one entry each per well. */
function settleMonth(ctx: Ctx, dayOf: number): void {
  const st = S(ctx);
  const c = toCalendar(Math.max(0, dayOf));
  const month = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][c.month - 1];
  let oilNet = 0;
  for (const p of st.production.producers) {
    const bbl = p.monthBbl;
    p.monthBbl = 0;
    p.months.push(bbl);
    const haulCents = p.monthHaulCents ?? bbl * HAULING_CENTS;
    const lineBbl = p.monthLineBbl ?? 0, lineCents = p.monthLineCents ?? 0, sedimentBbl = p.monthSedimentBbl ?? 0;
    const account = { month: month!, potentialBbl: p.monthPotentialBbl ?? bbl, chokedBbl: p.monthChokedBbl ?? 0, shortBbl: p.monthShortBbl ?? 0, soldBbl: bbl, grossCents: 0, haulCents, royaltyCents: 0, ...(lineBbl > 0 ? { lineBbl, lineCents, sedimentBbl } : {}) };
    p.monthPotentialBbl = 0; p.monthChokedBbl = 0; p.monthShortBbl = 0; p.monthHaulCents = 0;
    if (p.monthLineBbl !== undefined) { p.monthLineBbl = 0; p.monthLineCents = 0; p.monthSedimentBbl = 0; }
    if (bbl <= 0) { p.lastMonth = account; continue; }
    const gross = bbl * oilPriceCents(dayOf);
    const ref = { wellId: p.wellId, surveyId: p.surveyId };
    receive(st.ledger, ctx.now, "production", `Oil sold at Beaumont, ${month}: ${bbl.toLocaleString("en-US")} bbl from the ${p.name}`, "oilSales", gross, ref);
    if (haulCents > 0 || lineBbl === 0) pay(st.ledger, ctx.now, "production", `Hauling to the railhead, ${month}: ${(bbl + sedimentBbl - lineBbl).toLocaleString("en-US")} bbl by the teams`, "hauling", haulCents, ref);
    if (lineBbl > 0) pay(st.ledger, ctx.now, "production", `Pipe line charges, ${month}: ${lineBbl.toLocaleString("en-US")} bbl run (tariff, loading, storage; ${sedimentBbl.toLocaleString("en-US")} bbl deducted for sediment)`, "hauling", lineCents, ref);
    const lease = st.leases.leases.find((l) => l.surveyId === p.surveyId);
    const owner = surveyById(p.surveyId)?.owner ?? "the owner";
    const royalty = Math.round(gross * (lease?.royalty ?? 1 / 8));
    pay(st.ledger, ctx.now, "production", `Royalty to ${owner}, ${month}: one-eighth`, "royalty", royalty, ref);
    p.lastMonth = { ...account, grossCents: gross, royaltyCents: royalty };
    oilNet += gross - haulCents - lineCents - royalty;
  }
  settleBank(ctx, month!, oilNet);
  purchaserMonth(ctx);
  // Beaumont's shipments from the field by other operators: public, monthly.
  const others = st.rush.monthOthersBbl;
  st.rush.lastMonthOthersBbl = others;
  st.rush.monthOthersBbl = 0;
  if (others > 0) tellNews(ctx, { event: "shipments", wellId: null, operator: null, surveyId: null, x: null, y: null, depthFt: null, bbl: others, text: `Other operators shipped ${others.toLocaleString("en-US")} bbl from the field to the railhead in ${month}.` });
}

// ── The Rush (M8b) ──────────────────────────────────────────────────────────────────────

/** A piece of news reaches Beaumont, and the company hears it. */
function tellNews(ctx: Ctx, n: { event: "spud" | "oil" | "gas" | "dry" | "shipments" | "line" | "rig"; wellId: string | null; name?: string | null; operator: string | null; surveyId: string | null; x: number | null; y: number | null; depthFt: number | null; bbl: number | null; text: string }): void {
  ctx.schedule(ctx.now, "knowledge.news", { kind: "news", provenance: "hearsay", ...n, name: n.name ?? null } as unknown as Json);
  if (n.event !== "shipments") ctx.emit({ type: "rush.news", severity: "info", interrupt: n.event === "oil", data: { message: n.text } });
}

/** Every well whose end the county knows: the company's (from its accounts) and other operators'. */
function publicWells(st: OperationsState): PublicWell[] {
  const out: PublicWell[] = [];
  for (const e of st.notebook) if (e.kind === "account") out.push({ x: e.x, y: e.y, t: e.t, result: e.result, depthFt: e.deepestFt });
  for (const w of st.rush.wells) if (w.status !== "drilling") out.push({ x: w.x, y: w.y, t: w.knownAt!, result: w.status, depthFt: w.depthFt ?? 0 });
  return out;
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * One day of the Rush: rival leases lapse or are held; ventures that waited too long for a rig give
 * up; idle rigs are hired; sustained want of rigs sends one to the county; and, if the field draws
 * them, an operator takes a lease where the public facts point and drills it when a rig can be had.
 * A well's outcome is decided by the ground when it is spudded and kept hidden until it is done.
 * No strike, no Rush (and before one, none of this touches the world: no contractor, no venture).
 */
function rushDay(ctx: Ctx): void {
  const st = S(ctx);
  const r = st.rush;
  const now = ctx.now;
  for (const l of r.leases) {
    if (l.until > now) continue;
    // Held while the operator has a well drilling or producing on it, or waits for a rig to drill it.
    if (r.wells.some((w) => w.surveyId === l.surveyId && w.operator === l.operator && (w.status === "drilling" || w.status === "oil")) || (r.waiting ?? []).some((v) => v.surveyId === l.surveyId && v.operator === l.operator)) l.until = now + RUSH.leaseDays * MINUTES_PER_DAY;
  }
  r.leases = r.leases.filter((l) => l.until > now);
  const pw = publicWells(st);
  const heat = excitement(pw, now);
  giveUpWaiting(ctx);
  hireIdleRigs(ctx);
  idleRigsDay(ctx, heat);
  sendForRig(ctx);
  if (heat <= 0) return;
  if (r.wells.length + (r.waiting?.length ?? 0) >= RUSH.maxWells) return;
  if (ctx.random("rush:spud") >= Math.min(RUSH.maxPerDay, RUSH.perDay * heat)) return;
  // Who: a newcomer, or an operator already in the field.
  const fresh = OPERATORS.filter((o) => !r.operators.includes(o));
  const operator = r.operators.length === 0 || (fresh.length > 0 && ctx.random("rush:who") < RUSH.newcomer) ? fresh[Math.floor(ctx.random("rush:new") * fresh.length)]! : r.operators[Math.floor(ctx.random("rush:old") * r.operators.length)]!;
  const companyLeased = st.leases.leases.filter((l) => l.status === "active" && l.expiresAt > now).map((l) => l.surveyId);
  const wells = [...companyHoles(st), ...r.wells, ...(r.waiting ?? [])];
  const site = chooseSite({ wells: pw, allWells: wells, print: printedMap(ctx.seed), companyLeased, rivalLeases: r.leases, operator }, () => ctx.random("rush:site"));
  if (!site) return;
  if (!r.operators.includes(operator)) r.operators.push(operator);
  const held = !!rivalHolder(r, site.surveyId, now);
  if (!held) r.leases.push({ surveyId: site.surveyId, operator, since: now, until: now + RUSH.leaseDays * MINUTES_PER_DAY });
  // A venture: drilled at once if a contractor's rig stands idle, else it waits for one, publicly.
  const venture: WaitingVenture = { id: `vt-${r.next++}`, operator, surveyId: site.surveyId, x: site.x, y: site.y, since: now };
  r.contractors ??= [];
  r.waiting ??= [];
  const rig = nextRig(st, venture);
  if (rig === "company") { makeOffer(ctx, venture); return; }
  if (rig) { spudRival(ctx, venture, rig); return; }
  r.waiting.push(venture);
  const survey = surveyById(site.surveyId)?.name ?? "";
  const text = held ? `${cap1(operator)} wants another well on the ${survey} survey and is waiting on a rig.` : `${cap1(operator)} has leased the ${survey} survey and is waiting on a rig.`;
  tellNews(ctx, { event: "rig", wellId: null, operator, surveyId: site.surveyId, x: site.x, y: site.y, depthFt: null, bbl: null, text });
}

/** A venture's well is spudded with a contractor's rig: the ground decides now what it will find, and keeps it hidden. */
function spudRival(ctx: Ctx, v: WaitingVenture, rig: Contractor): void {
  const st = S(ctx);
  const r = st.rush;
  const now = ctx.now;
  const n = r.wells.filter((w) => w.operator === v.operator).length + 1;
  const id = `rv-${r.next++}`;
  // Step 3: the venture's money (the purse it always drew, now in dollars), and the terms the
  // contractor's own money lets it offer; together they say how deep the hole can go.
  // Step 5: a venture that offered the company its hole first keeps the money it had then.
  const kept = st.commercial?.ventureCapital?.[v.id];
  if (kept !== undefined) delete st.commercial!.ventureCapital![v.id];
  const capitalCents = kept ?? ventureCapitalCents(ctx.random("rush:purse"));
  const books = booksOf(st, rig);
  const form = termsFor(books.cashCents, capitalCents, books);
  const maxDays = form === "day" ? Math.floor(Math.max(0, capitalCents - CONTRACT.derrickCents) / CONTRACT.dayRateCents) : null;
  const out = resolveRival(ctx.seed, v.x, v.y, affordableFt(capitalCents, form), ctx.random("rush:luck"), ctx.random("rush:lost"), ctx.random("rush:pace"), maxDays);
  (commercialOf(st).contracts ??= {})[id] = { contractor: rig.id, form, capitalCents: capitalCents - CONTRACT.derrickCents, startedAt: now };
  // When it will finish is hidden (it follows from the ground): only the scheduled event holds it.
  const well: RivalWell = { id, name: `${v.operator}'s No. ${n}`, operator: v.operator, surveyId: v.surveyId, x: v.x, y: v.y, spudAt: now, knownAt: null, status: "drilling", depthFt: null };
  r.wells.push(well);
  rig.wellId = id;
  st.field.pending[id] = { result: out.result, depthFt: out.depthFt, lost: out.lost };
  ctx.schedule(now + out.days * MINUTES_PER_DAY, "rush.done", { id });
  const survey = surveyById(v.surveyId)?.name ?? "";
  tellNews(ctx, { event: "spud", wellId: id, name: well.name, operator: v.operator, surveyId: v.surveyId, x: v.x, y: v.y, depthFt: null, bbl: null, text: `${cap1(v.operator)} is putting up a derrick on the ${survey} survey, with ${rig.name}'s rig.` });
}

/** Idle rigs are hired by the ventures that have waited longest (first come, first served). */
function hireIdleRigs(ctx: Ctx): void {
  const st = S(ctx);
  const r = st.rush;
  if (!r.waiting?.length || !r.contractors?.length) return;
  for (let rig = nextRig(st, r.waiting[0]); rig && r.waiting.length; rig = r.waiting.length ? nextRig(st, r.waiting[0]) : undefined) {
    const v = r.waiting.shift()!;
    if (rig === "company") { makeOffer(ctx, v); continue; }
    if (!v.company) { spudRival(ctx, v, rig); continue; }
    // Step 4: the company's turn. It needs a derrick and its deposit in hand now, and no hole going.
    const busy = !!activeHole(st);
    const survey = surveyById(v.surveyId);
    if (busy || !survey || !activeLease(st.leases, v.surveyId, ctx.now) || available(st) < dollarsToCents(COSTS.rigUp) + v.company.depositCents) {
      notice(ctx, `${cap1(rig.name)}'s rig came free for the company's turn, but ${busy ? "a well is going" : !survey || !activeLease(st.leases, v.surveyId, ctx.now) ? "the lease is gone" : "the company has not the money for the derrick and the deposit"}: the place in line is given up.`);
      continue;
    }
    engageHired(ctx, rig, v.surveyId, v.x, v.y, v.company.depositCents);
  }
}

/** Ventures that have waited past their patience give their leases up. */
function giveUpWaiting(ctx: Ctx): void {
  const r = S(ctx).rush;
  if (!r.waiting?.length) return;
  const now = ctx.now;
  // The company keeps its own place in line as long as it likes (it may give it up).
  const gone = r.waiting.filter((v) => !v.company && now - v.since >= RIGS.ventureWaitDays * MINUTES_PER_DAY);
  if (!gone.length) return;
  r.waiting = r.waiting.filter((v) => !gone.includes(v));
  for (const v of gone) {
    // Its lease goes back, unless the operator holds that survey for a well of its own.
    if (!r.wells.some((w) => w.surveyId === v.surveyId && w.operator === v.operator)) r.leases = r.leases.filter((l) => !(l.surveyId === v.surveyId && l.operator === v.operator));
    const survey = surveyById(v.surveyId)?.name ?? "";
    tellNews(ctx, { event: "rig", wellId: null, operator: v.operator, surveyId: v.surveyId, x: v.x, y: v.y, depthFt: null, bbl: null, text: `${cap1(v.operator)} has given up the ${survey} survey: no rig could be had.` });
  }
}

/**
 * Sustained want of rigs draws one to the county: when a venture has waited long enough, a
 * contractor elsewhere sends a rig by rail (one at a time). Not one per waiting venture: rigs stay
 * scarce while the field wants more than come. The contractor's plan is its own (private) until
 * the rig comes in. It reads nothing of the company's money.
 */
function sendForRig(ctx: Ctx): void {
  const st = S(ctx);
  const r = st.rush;
  if (!r.waiting?.length || !unmetDemand(r.waiting, ctx.now)) return;
  const c: CommercialState = (st.commercial ??= { rigsEnRoute: 0 });
  if (c.rigsEnRoute > 0) return;
  c.rigsEnRoute++;
  ctx.schedule(ctx.now + RIGS.railDays * MINUTES_PER_DAY, "rush.rigArrives", null);
}

/** The county's contractors' private affairs, made when first needed. */
function commercialOf(st: OperationsState): CommercialState {
  return (st.commercial ??= { rigsEnRoute: 0 });
}

const newBooks = (): ContractorBooks => ({ cashCents: CONTRACT.arrivalCashCents, earnedCents: 0, spentCents: 0, jobs: 0, lostByFoot: 0, unpaidCents: 0, marginCents: 0 });

/** A contractor's books (a contractor from before step 3 starts with a newcomer's working money). */
function booksOf(st: OperationsState, c: Contractor): ContractorBooks {
  const books = (commercialOf(st).books ??= {});
  return (books[c.id] ??= newBooks());
}

/** A rival well is done: the venture pays its contractor what the terms say, as far as its money goes. */
function settle(ctx: Ctx, w: RivalWell, rig: Contractor, ft: number, lost: boolean): void {
  const st = S(ctx);
  const contracts = commercialOf(st).contracts ?? {};
  const k = contracts[w.id];
  if (!k) return;
  delete contracts[w.id];
  const days = Math.round((ctx.now - k.startedAt) / MINUTES_PER_DAY);
  const { owedCents, costCents } = settlement(k.form, ft, days, lost);
  const paid = k.capitalCents === null ? owedCents : Math.min(owedCents, k.capitalCents);
  const b = booksOf(st, rig);
  b.cashCents += paid - costCents;
  b.earnedCents += paid;
  b.spentCents += costCents;
  b.marginCents += paid - costCents;
  b.jobs++;
  if (k.form === "footage" && lost) b.lostByFoot++;
  if (paid < owedCents) {
    b.unpaidCents += owedCents - paid;
    tellNews(ctx, { event: "rig", wellId: null, operator: w.operator, surveyId: w.surveyId, x: null, y: null, depthFt: null, bbl: null, text: `${cap1(w.operator)} could not pay ${rig.name} in full for ${w.name}.` });
  }
}

/**
 * A day for the rigs standing idle in the county: each costs its contractor a day's keep, and each
 * contractor decides whether to wait for work or ship out (`leaves`): out of money, or with too
 * little work in view for the waiting to pay, the last-come idle rigs first.
 */
function idleRigsDay(ctx: Ctx, heat: number): void {
  const st = S(ctx);
  const idle = (st.rush.contractors ?? []).filter((c) => present(c) && c.wellId === null);
  if (!idle.length) return;
  const rate = venturesPerDay(heat);
  let turn = 0;
  for (const c of idle) {
    const b = booksOf(st, c);
    b.cashCents -= CONTRACT.idleDayCents;
    b.spentCents += CONTRACT.idleDayCents;
    const expected = b.jobs > 0 ? Math.max(0, b.marginCents / b.jobs) : priorJobCents;
    // Its turn for the next venture: after the idle rigs that came before it and are staying.
    const why = leaves(b.cashCents, turn + 1, rate, expected);
    if (!why) { turn++; continue; }
    c.left = { at: ctx.now, why };
    if (why === "slack") { b.cashCents -= CONTRACT.railCents; b.spentCents += CONTRACT.railCents; }
    const text = why === "slack" ? `${cap1(c.name)} has shipped its rig out of Beaumont by rail: too little work in the field to wait for.` : `${cap1(c.name)} is done in the county: its money spent, its outfit is sold in Beaumont.`;
    tellNews(ctx, { event: "rig", wellId: null, operator: null, surveyId: null, x: null, y: null, depthFt: null, bbl: null, text });
  }
}

/** Step 4: a hired rig works the tools itself: the company directs the hole, it does not drive the line. */
function noHands(w: Well): void {
  if (w.hired) throw new CommandRejected("The contractor's crew works the tools. Give your orders for the hole: pipe, depth, or to stop.");
}

/** Step 4: where a hired well would go (the same rules as staking the company's own). */
function hireSite(ctx: Ctx, p: { x?: unknown; y?: unknown }): Survey {
  const st = S(ctx);
  if (activeHole(st)) throw new CommandRejected("You already have a well going.");
  if (clientHole(st)) throw new CommandRejected(`The company's rig is drilling ${st.client!.operator}'s well: one hole at a time.`);
  if (!(st.rush.contractors ?? []).length) throw new CommandRejected("No drilling contractor has come to the county yet.");
  if (typeof p?.x !== "number" || typeof p?.y !== "number") throw new CommandRejected("Choose a place to drill.");
  const survey = SURVEYS.find((s) => insidePoly(s.poly, p.x as number, p.y as number));
  if (!survey) throw new CommandRejected("Drill on surveyed land.");
  if (!activeLease(st.leases, survey.id, ctx.now)) throw new CommandRejected(`You hold no lease on the ${survey.name} survey. Lease it first.`);
  if (pulling(st)) throw new CommandRejected("The rig is pulling casing from the last hole.");
  return survey;
}

/** Step 4: a deposit, in whole cents, at least the least a hole may be contracted for. */
function depositOf(p: { depositCents?: unknown }, least = MIN_DEPOSIT_CENTS): number {
  const d = p?.depositCents;
  if (typeof d !== "number" || !Number.isFinite(d) || d < least) throw new CommandRejected(`Set aside at least $${Math.ceil(least / 100)}.`);
  return Math.round(d);
}

/**
 * Step 4: the company's well, drilled with a contractor's rig. The company pays its derrick and sets
 * the deposit aside; the terms are the contractor's (by the foot only when it could stand to lose
 * the hole, at the pace it reckons by); the deposit sets how deep or how long.
 */
function engageHired(ctx: Ctx, rig: Contractor, surveyId: string, x: number, y: number, depositCents: number): void {
  const st = S(ctx);
  const survey = surveyById(surveyId)!;
  const books = booksOf(st, rig);
  const form = termsForFt(books.cashCents, depositLimits(depositCents, "footage").limitFt!, books);
  const man = drillerOfContractor(ctx.seed, rig);
  const n = holesBegun(st) + 1;
  const id = `ours-${n}`;
  pay(st.ledger, ctx.now, "drilling", `Derrick raised for the ${survey.name} No. ${n}`, "drilling", dollarsToCents(COSTS.rigUp), { wellId: id, surveyId });
  post(st.ledger, ctx.now, "drilling", `Set aside with ${rig.name} for the ${survey.name} No. ${n}, ${form === "footage" ? "by the foot" : "by the day"}`, [{ account: "deposit", cents: depositCents }, { account: "cash", cents: -depositCents }], { wellId: id, surveyId });
  const hired: HiredRig = { contractor: rig.id, form, depositCents, ...depositLimits(depositCents, form) };
  const hole = beginHole(st, {
    id, name: `${survey.name} No. ${n}`, x, y, surveyId, spudAt: ctx.now,
    status: "rigging", depthFt: 0, reachFt: 1, fillFt: 0, sharp: 1, casedFt: 0, openSandFt: 0,
    feeding: false, auto: true, busy: null, lastBailFt: 0, rop: 0, contact: 0, idleTicks: 0, lowFundsWarned: false, strings: [], leakFt: 0, waterFt: [], driller: man.id, fishCount: 0, drive: null, collapse: null, lastInflow: 0, lastBailAt: ctx.now, sandInFt: 0,
    hired,
  });
  rig.wellId = id;
  recordOf(st, hole).wells++;
  startOp(ctx, hole, "rigup");
  ctx.schedule(ctx.now + TICK_MINUTES, "rig.tick");
  const terms = form === "footage" ? `by the foot at ${usd(CONTRACT.footageCents)}, to ${hired.limitFt} ft` : `by the day at ${usd(CONTRACT.dayRateCents)}, for ${hired.limitDays} days`;
  notice(ctx, `${cap1(rig.name)}'s rig is going up over the ${hole.name}, ${man.name} driving the tools: ${terms}.`);
  tellNews(ctx, { event: "spud", wellId: id, name: hole.name, operator: "the company", surveyId, x, y, depthFt: null, bbl: null, text: `The company is putting up a derrick on the ${survey.name} survey, with ${rig.name}'s rig.` });
}

/** Step 4: the deposit runs out (by the foot at the depth it buys, by the day at the days it buys): the hole stops there. Warned before. */
function contractRunOut(ctx: Ctx, w: Well): boolean {
  const h = w.hired!;
  const days = Math.ceil((ctx.now - w.spudAt) / MINUTES_PER_DAY);
  const used = h.form === "footage" ? w.depthFt / h.limitFt! : days / h.limitDays!;
  if (used >= 1) {
    finish(ctx, w, "dry", h.form === "footage" ? `The ${w.name} has reached ${h.limitFt} ft, as deep as the deposit pays for. It is plugged there.` : `The deposit's ${h.limitDays} days are run on the ${w.name}. It is plugged at ${Math.round(w.depthFt)} ft.`);
    return true;
  }
  if (!h.warned && used >= 0.85) {
    h.warned = true;
    report(ctx, "lowfunds", h.form === "footage" ? `The ${w.name} is at ${Math.round(w.depthFt)} ft; the deposit pays to ${h.limitFt} ft. Set more aside to go deeper, or it stops there.` : `The ${w.name} has run ${days} of the deposit's ${h.limitDays} days. Set more aside to go on, or it stops.`, true);
  }
  return false;
}

/**
 * Step 4: a hired hole is done. The company owes what the terms say (by the foot, the feet made,
 * nothing if the hole was lost; by the day, every day), paid from its deposit; the rest of the deposit
 * comes back. The contractor's books take the pay against its crew's days, it learns its pace from the
 * hole, keeps its note of it, and its rig is free for the next in line.
 */
function settleHired(ctx: Ctx, w: Well, lost: boolean, account: AccountEvidence): void {
  const st = S(ctx);
  const h = w.hired!;
  const rig = hiredBy(st, w);
  const days = Math.max(1, Math.ceil((ctx.now - w.spudAt) / MINUTES_PER_DAY));
  const ft = Math.min(Math.round(w.depthFt), h.limitFt ?? Infinity);
  const { owedCents, costCents } = settlement(h.form, ft, Math.min(days, h.limitDays ?? days), lost);
  const owed = Math.min(owedCents, h.depositCents);
  const back = h.depositCents - owed;
  const lines: { account: "deposit" | "drilling" | "cash"; cents: number }[] = [{ account: "deposit", cents: -h.depositCents }];
  if (owed > 0) lines.push({ account: "drilling", cents: owed });
  if (back > 0) lines.push({ account: "cash", cents: back });
  post(st.ledger, ctx.now, "drilling", `Settled with ${rig?.name ?? "the contractor"} for the ${w.name}: ${usd(owed)}${back > 0 ? `, ${usd(back)} back` : ""}`, lines, { wellId: w.id, surveyId: w.surveyId });
  if (!rig) return;
  const b = booksOf(st, rig);
  // By the day the crew's days past the deposit are not worked (the hole stops); by the foot the contractor carries them.
  const crewCost = h.form === "day" ? Math.min(days, h.limitDays ?? days) * CONTRACT.workDayCents : costCents;
  b.cashCents += owed - crewCost;
  b.earnedCents += owed;
  b.spentCents += crewCost;
  b.marginCents += owed - crewCost;
  b.jobs++;
  if (h.form === "footage" && lost) b.lostByFoot++;
  b.fullFeet = (b.fullFeet ?? 0) + Math.round(w.depthFt);
  b.fullDrillDays = (b.fullDrillDays ?? 0) + Math.max(1, days - HOLE.rigUpDays);
  ((commercialOf(st).notes ??= {})[rig.id] ??= []).push({ holder: rig.id, capacity: "contractor", for: "the company", evidence: account });
  rig.wellId = null;
  hireIdleRigs(ctx);
  if (rig.wellId === null) tellNews(ctx, { event: "rig", wellId: null, operator: null, surveyId: null, x: null, y: null, depthFt: null, bbl: null, text: `${cap1(rig.name)}'s rig is done on the company's ${w.name} and stands idle, for hire.` });
}

// ── Step 5: the company sells drilling ────────────────────────────────────────────────

/**
 * The next rig for a venture: the idle rigs in the order they came to the county, the company's
 * among them (when put out for hire, idle, and not asked already) in a newcomer's place, after the
 * rigs that were here when it was first put out. Without the company's rig for hire this is
 * exactly the step 2 order.
 */
function nextRig(st: OperationsState, v: WaitingVenture | undefined): Contractor | "company" | undefined {
  const cs = st.rush.contractors ?? [];
  const f = st.forHire;
  if (!f || !v || !companyCanTake(st, v)) return idleRig(cs);
  return idleRig(cs.slice(0, f.after)) ?? "company";
}

/** Whether the company's rig may be offered this venture's hole now. */
function companyCanTake(st: OperationsState, v: WaitingVenture): boolean {
  if (!st.bank.rigOwned || st.offer || v.company) return false;
  if (rigJob(st).kind !== "idle" || activeHole(st)) return false;
  return !(st.commercial?.declined ?? []).includes(v.id);
}

const contractingOf = (st: OperationsState): ContractingBook => (st.contracting ??= { jobs: 0, paidCents: 0, shortCents: 0, lost: 0, offers: 0, declined: 0 });

/** How deep a venture's money takes its hole on the company's terms: whole feet by the foot, whole days by the day. */
function clientLimits(capitalCents: number, form: "footage" | "day"): { limitFt: number | null; limitDays: number | null } {
  const left = Math.max(0, capitalCents - CONTRACT.derrickCents);
  return form === "footage" ? { limitFt: affordableFt(capitalCents, "footage"), limitDays: null } : { limitFt: null, limitDays: Math.floor(left / CONTRACT.dayRateCents) };
}

/**
 * A venture offers the company's rig its hole: who asks, where, on the company's terms, and how
 * deep its money goes. The rig is spoken for until the company answers, for a day.
 */
function makeOffer(ctx: Ctx, v: WaitingVenture): void {
  const st = S(ctx);
  const c = commercialOf(st);
  const capital = (c.ventureCapital ??= {})[v.id] ??= ventureCapitalCents(ctx.random("rush:purse"));
  const form = st.forHire!.form;
  const principal = principalOf(ctx.seed, v.operator);
  const id = `of-${st.rush.next++}`;
  st.offer = { id, ventureId: v.id, operator: v.operator, principal, surveyId: v.surveyId, x: v.x, y: v.y, form, ...clientLimits(capital, form), madeAt: ctx.now, until: ctx.now + MINUTES_PER_DAY, since: v.since };
  contractingOf(st).offers++;
  ctx.schedule(st.offer.until, "contract.lapse", { id });
  const survey = surveyById(v.surveyId)?.name ?? "";
  const how = form === "footage" ? `by the foot, as deep as ${st.offer.limitFt!.toLocaleString("en-US")} ft` : `by the day, for as long as ${st.offer.limitDays} days`;
  ctx.emit({ type: "contract.offer", severity: "notice", interrupt: true, data: { id, message: `${st.offer.principal.name}, ${principal.calling}, asks for the company's rig: ${cap1(v.operator)} wants a well on the ${survey} survey, ${how}. It pays for the derrick and the pipe. Answer within the day.` } });
}

/** The company turns an offer down (or lets it lapse): the venture keeps its place at the head of the line. */
function turnDown(ctx: Ctx): void {
  const st = S(ctx);
  const o = st.offer!;
  st.offer = null;
  (commercialOf(st).declined ??= []).push(o.ventureId);
  contractingOf(st).declined++;
  (st.rush.waiting ??= []).unshift({ id: o.ventureId, operator: o.operator, surveyId: o.surveyId, x: o.x, y: o.y, since: o.since });
  hireIdleRigs(ctx);
}

/** The company takes the job: the venture's derrick goes up over its hole, the company's crew and driller on the tools. */
function engageClient(ctx: Ctx, o: ClientOffer): void {
  const st = S(ctx);
  const r = st.rush;
  const c = commercialOf(st);
  const capital = c.ventureCapital?.[o.ventureId] ?? 0;
  if (c.ventureCapital) delete c.ventureCapital[o.ventureId];
  st.offer = null;
  const n = r.wells.filter((w) => w.operator === o.operator).length + 1;
  const id = `rv-${r.next++}`;
  const name = `${o.operator}'s No. ${n}`;
  (c.contracts ??= {})[id] = { contractor: "company", form: o.form, capitalCents: capital - CONTRACT.derrickCents, startedAt: ctx.now, spentCents: 0 };
  r.wells.push({ id, name, operator: o.operator, surveyId: o.surveyId, x: o.x, y: o.y, spudAt: ctx.now, knownAt: null, status: "drilling", depthFt: null });
  // The engine speaks of "the X's No. n": the operator's own article is dropped from the hole's name.
  const hole: Well = {
    id, name: name.replace(/^the /, ""), x: o.x, y: o.y, surveyId: o.surveyId, spudAt: ctx.now,
    status: "rigging", depthFt: 0, reachFt: 1, fillFt: 0, sharp: 1, casedFt: 0, openSandFt: 0,
    feeding: false, auto: true, busy: null, lastBailFt: 0, rop: 0, contact: 0, idleTicks: 0, lowFundsWarned: false, strings: [], leakFt: 0, waterFt: [], driller: st.crew.driller.id, fishCount: 0, drive: null, collapse: null, lastInflow: 0, lastBailAt: ctx.now, sandInFt: 0,
    client: { rivalId: id, form: o.form },
  };
  st.client = { rivalId: id, ventureId: o.ventureId, operator: o.operator, principal: o.principal, form: o.form, limitFt: o.limitFt, limitDays: o.limitDays, hole, withdrawn: false, settled: null };
  contractingOf(st).jobs++;
  (st.crew.records[st.crew.driller.id] ??= emptyRecord()).wells++;
  startOp(ctx, hole, "rigup");
  ctx.schedule(ctx.now + TICK_MINUTES, "rig.tick");
  const survey = surveyById(o.surveyId)?.name ?? "";
  notice(ctx, `The company's rig is going up over ${name}, for ${o.principal.name}: ${o.form === "footage" ? `by the foot, as deep as ${o.limitFt!.toLocaleString("en-US")} ft` : `by the day, for as long as ${o.limitDays} days`}.`);
  tellNews(ctx, { event: "spud", wellId: id, name, operator: o.operator, surveyId: o.surveyId, x: o.x, y: o.y, depthFt: null, bbl: null, text: `${cap1(o.operator)} is putting up a derrick on the ${survey} survey, with the company's rig.` });
}

/** Whose call a recommendation on a venture's hole is: the venture's (pipe, depth; by the day, fishing) or the company's. */
function ventureCalls(kind: Recommendation["kind"], form: "footage" | "day"): boolean {
  if (kind === "case" || kind === "drive" || kind === "setdrive" || kind === "decide" || kind === "quit") return true;
  return form === "day";
}

/**
 * The venture decides, as its money allows (D3, D5): pipe its driller calls for, if it can pay for
 * it; fishing by the day, while it can pay for it, and the hole given up when it cannot; otherwise
 * it drills on to where its money stops. Its answer is the crew's to remember, as the company's is.
 */
function ventureDecides(ctx: Ctx, w: Well, advice: Advice): void {
  const st = S(ctx);
  const op = st.client!.operator;
  const no = (why: string) => {
    st.crew.declined[advice.kind] = circumstances(st, w, ctx.now);
    note(ctx, w.id, "advice", `${advice.text} ${why}`);
  };
  try {
    if (advice.kind === "case") { caseNow(ctx, w); note(ctx, w.id, "acted", `${advice.text} ${cap1(op)} pays for the pipe.`); return; }
    if (advice.kind === "drive") { buyDriveHead(ctx); driveNow(ctx, w); note(ctx, w.id, "acted", `${advice.text} ${cap1(op)} pays for the pipe.`); return; }
    if (advice.kind === "setdrive") { setDrive(ctx, w, false); note(ctx, w.id, "acted", advice.text); return; }
    if (advice.kind === "fish" || (advice.kind === "abandon" && w.status === "stuck")) {
      fishNow(ctx, w, ` (${op}'s account)`);
      note(ctx, w.id, "acted", `A fishing job, at ${op}'s cost: by the day, it pays while its money lasts.`);
      return;
    }
  } catch (err) {
    if (!(err instanceof CommandRejected)) throw err;
    if (w.status === "stuck" || w.collapse) {
      finish(ctx, w, "dry", `${cap1(op)} has not the money for another fishing job, and gives the ${w.name} up at ${Math.round(w.depthFt)} ft.`);
      return;
    }
    no(`${cap1(op)} has not the money for it: we drill on.`);
    return;
  }
  // Stalled, a decision on the hole's cost, or quitting: the venture drills on to where its money stops.
  no(`${cap1(op)} drills on, as far as its money goes.`);
}

/** The player may not give the venture's orders on its hole. */
function operatorsCall(ctx: Ctx, w: Well, what: "pipe" | "fishing"): void {
  if (!w.client) return;
  const op = S(ctx).client!.operator;
  if (what === "pipe") throw new CommandRejected(`Pipe in ${op}'s hole is ${op}'s to order and to pay for. Its driller's advice goes to it.`);
  throw new CommandRejected(`By the day, ${op} decides whether to fish, and pays for it while its money lasts.`);
}

/** While an offer waits, or the rig is on a venture's hole, the rig is held. */
function rigHeld(st: OperationsState, job: ReturnType<typeof rigJob>): void {
  if (st.offer) throw new CommandRejected(`${st.offer.principal.name} is waiting on your answer about the rig.`);
  if (job.kind === "client") throw new CommandRejected(`The rig is drilling ${st.client!.operator}'s well. Take it off the job first.`);
}

/**
 * A venture's hole ends where its money does: before the feet it cannot pay for (a tick makes at
 * most a foot or two), or at the end of the last day it can. So a hole stopped for want of money is
 * a hole finished to its money, not a bill it cannot meet.
 */
const CLIENT_FT_MARGIN = 2;
function clientRunOut(ctx: Ctx, w: Well): boolean {
  const st = S(ctx);
  const left = ventureLeft(st, w);
  const days = Math.max(1, Math.ceil((ctx.now - w.spudAt) / MINUTES_PER_DAY));
  const op = st.client!.operator;
  const dayEnds = Math.ceil((ctx.now + TICK_MINUTES - w.spudAt) / MINUTES_PER_DAY) > days;
  const out = w.client!.form === "footage"
    ? (Math.round(w.depthFt) + CLIENT_FT_MARGIN) * CONTRACT.footageCents > left
    : days * CONTRACT.dayRateCents >= left || (dayEnds && (days + 1) * CONTRACT.dayRateCents > left);
  if (out) {
    finish(ctx, w, "dry", w.client!.form === "footage"
      ? `The ${w.name} has reached ${Math.round(w.depthFt)} ft, as deep as ${op}'s money pays for. It is plugged there.`
      : `${cap1(op)}'s money is spent after ${days} days on the ${w.name}. It is plugged at ${Math.round(w.depthFt)} ft.`);
    return true;
  }
  return false;
}

/**
 * A venture's hole is done. The venture pays what the terms say (by the foot, the feet made and
 * nothing if the hole is lost or left; by the day, every day), as far as its money goes; what it
 * cannot pay is the company's loss. Its well is public as its own: the field hears how it ended,
 * and if it found oil it flows for the venture. The rig is free for the next in line.
 */
function settleClient(ctx: Ctx, w: Well, status: "gusher" | "dry", outcome: string, lost: boolean): void {
  const st = S(ctx);
  const job = st.client!;
  const c = commercialOf(st);
  const days = Math.max(1, Math.ceil((ctx.now - w.spudAt) / MINUTES_PER_DAY));
  // By the foot, the venture pays for no more feet than its money covers (the hole stops there).
  const ft = job.form === "footage" ? Math.min(Math.round(w.depthFt), Math.floor(ventureLeft(st, w) / CONTRACT.footageCents)) : Math.round(w.depthFt);
  const depth = Math.round(w.depthFt);
  const { owedCents } = settlement(job.form, ft, days, lost);
  const paid = Math.min(owedCents, ventureLeft(st, w));
  if (c.contracts) delete c.contracts[job.rivalId];
  const book = contractingOf(st);
  book.paidCents += paid;
  book.shortCents += owedCents - paid;
  if (lost && job.form === "footage") book.lost++;
  job.settled = { owedCents, paidCents: paid, shortCents: owedCents - paid, lost };
  if (paid > 0) receive(st.ledger, ctx.now, "contracting", `Paid by ${job.operator} for the ${w.name}: ${job.form === "footage" ? `${ft.toLocaleString("en-US")} ft by the foot` : `${days} days by the day`}`, "contracting", paid, { wellId: w.id, surveyId: w.surveyId });
  if (paid < owedCents) {
    tellNews(ctx, { event: "rig", wellId: null, operator: job.operator, surveyId: w.surveyId, x: null, y: null, depthFt: null, bbl: null, text: `${cap1(job.operator)} could not pay the company in full for ${w.name}.` });
    notice(ctx, `${cap1(job.operator)} owed the company ${usd(owedCents)} for the ${w.name} and could pay only ${usd(paid)}.`);
  }
  // The venture's well, as the county knows it.
  const rv = st.rush.wells.find((x) => x.id === job.rivalId);
  const result = status === "gusher" ? (outcome.startsWith("OIL") ? "oil" : "gas") : "dry";
  if (rv) {
    rv.status = result;
    rv.depthFt = depth;
    rv.knownAt = ctx.now;
    if (result === "oil") openTap(st.field, ctx.seed, rv.id, rv.x, rv.y, depth + RIVAL_TAP_INTO_PAY_FT);
    const survey = surveyById(rv.surveyId)?.name ?? "";
    const where = depth.toLocaleString("en-US");
    tellNews(ctx, { event: result, wellId: rv.id, name: rv.name, operator: rv.operator, surveyId: rv.surveyId, x: rv.x, y: rv.y, depthFt: depth, bbl: null, text: result === "oil" ? `${cap1(rv.name)} on the ${survey} survey came in, flowing oil from ${where} ft, on the company's rig.` : result === "gas" ? `${cap1(rv.name)} on the ${survey} survey blew in gas at ${where} ft, on the company's rig.` : `${cap1(rv.name)} on the ${survey} survey was abandoned dry at ${where} ft.` });
  }
  hireIdleRigs(ctx);
}

/** A contractor's rig comes in by rail: it is for hire, and the longest-waiting venture takes it. */
function rigArrives(ctx: Ctx): void {
  const st = S(ctx);
  const r = st.rush;
  if (st.commercial && st.commercial.rigsEnRoute > 0) st.commercial.rigsEnRoute--;
  r.contractors ??= [];
  r.waiting ??= [];
  // A contractor that shipped out for want of work, with money for the fare, is the first to come back.
  const back = r.contractors.find((c) => c.left?.why === "slack" && booksOf(st, c).cashCents >= CONTRACT.railCents);
  if (back) {
    const b = booksOf(st, back);
    b.cashCents -= CONTRACT.railCents;
    b.spentCents += CONTRACT.railCents;
    back.left = null;
    back.arrivedAt = ctx.now;
    tellNews(ctx, { event: "rig", wellId: null, operator: null, surveyId: null, x: null, y: null, depthFt: null, bbl: null, text: `${cap1(back.name)}'s rig has come back to Beaumont by rail, for hire.` });
  } else {
    const id = `ct-${r.next++}`;
    const rig: Contractor = { id, name: contractorName(r.contractors.length), arrivedAt: ctx.now, wellId: null, driller: contractorDriller(ctx.seed, id) };
    r.contractors.push(rig);
    (commercialOf(st).books ??= {})[rig.id] = newBooks();
    tellNews(ctx, { event: "rig", wellId: null, operator: null, surveyId: null, x: null, y: null, depthFt: null, bbl: null, text: `${cap1(rig.name)}'s rig has come in by rail to Beaumont, for hire.` });
  }
  hireIdleRigs(ctx);
}

/** How far into the pay a rival's well is opened (ft). */
export const RIVAL_TAP_INTO_PAY_FT = 2;

/** A rival well is done: what it found becomes known, and an oil well is opened on its tank. */
function rushDone(ctx: Ctx, id: string): void {
  const st = S(ctx);
  const w = st.rush.wells.find((x) => x.id === id);
  const out = st.field.pending[id];
  if (!w || !out || w.status !== "drilling") return;
  delete st.field.pending[id];
  w.status = out.result;
  w.depthFt = out.depthFt;
  w.knownAt = ctx.now;
  // Its rig is free again: the longest-waiting venture hires it at once, or it stands idle, for hire.
  const rig = st.rush.contractors?.find((c) => c.wellId === w.id);
  if (rig) {
    rig.wellId = null;
    settle(ctx, w, rig, out.depthFt, out.lost ?? false);
    // Step 4: what Beaumont saw its driller do (the outcome only: other operators' holes are not followed foot by foot),
    // and the contractor's own note of the hole (it drilled it; it knows how it ended, the day the county does).
    const man = drillerOfContractor(ctx.seed, rig);
    const rec = ((st.rush.drillerRecords ??= {})[man.id] ??= emptyRecord());
    rec.wells++;
    if (out.result === "oil") rec.oil++;
    else if (out.result === "dry") rec.dry++;
    ((commercialOf(st).notes ??= {})[rig.id] ??= []).push({ holder: rig.id, capacity: "contractor", for: w.operator, evidence: { kind: "outcome", wellId: w.id, result: out.result, depthFt: out.depthFt, t: ctx.now } });
  }
  // The depth is the top of the pay, rounded to the foot: the well is opened a little into it, so
  // the tap finds the trap the well found rather than the rock just above it (M10 Stage 2: before,
  // about half of rival oil wells opened a private 63,000-bbl tank the geology does not hold).
  if (out.result === "oil") openTap(st.field, ctx.seed, w.id, w.x, w.y, out.depthFt + RIVAL_TAP_INTO_PAY_FT);
  const survey = surveyById(w.surveyId)?.name ?? "";
  const ft = out.depthFt.toLocaleString("en-US");
  const text = out.result === "oil" ? `${cap1(w.name)} on the ${survey} survey came in, flowing oil from ${ft} ft.` : out.result === "gas" ? `${cap1(w.name)} on the ${survey} survey blew in gas at ${ft} ft.` : `${cap1(w.name)} on the ${survey} survey was abandoned dry at ${ft} ft.`;
  tellNews(ctx, { event: out.result, wellId: w.id, name: w.name, operator: w.operator, surveyId: w.surveyId, x: w.x, y: w.y, depthFt: out.depthFt, bbl: null, text });
  if (!rig) return;
  hireIdleRigs(ctx);
  if (rig.wellId === null) tellNews(ctx, { event: "rig", wellId: null, operator: null, surveyId: null, x: null, y: null, depthFt: null, bbl: null, text: `${cap1(rig.name)}'s rig is done on ${w.name} and stands idle, for hire.` });
}

function notice(ctx: Ctx, message: string): void {
  ctx.emit({ type: "company.notice", severity: "notice", interrupt: false, data: { message } });
}

/** Extend a lease by one term, from its current expiry. */
function renew(ctx: Ctx, lease: { expiresAt: number; renewals: number; surveyId: string }, message: string): void {
  lease.expiresAt = termEnd(lease.expiresAt);
  lease.renewals++;
  ctx.schedule(lease.expiresAt, "lease.term", { surveyId: lease.surveyId });
  notice(ctx, message);
}

/** Public news: where the company's wells have come in with oil. */
function news(st: OperationsState): PublicNews {
  // Oil has come in nearby, the company's strikes and other operators' alike, and a purchaser's line gathers there: land asks more.
  return publicNews(st);
}

/** Cash that can be spent now: the books less rig time run today and not yet entered. */
function available(st: OperationsState): number {
  return cashCents(st.ledger) - accruedCents(st);
}

export function nextMidnight(t: number): number {
  return (Math.floor(t / MINUTES_PER_DAY) + 1) * MINUTES_PER_DAY;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"];

/** Enter the rig time run since the last posting as one line in the books. */
function flushRigTime(ctx: Ctx, dayOf: number): void {
  const st = S(ctx);
  const cents = accruedCents(st);
  const hours = Math.round((st.accrued.ticks * TICK_MINUTES) / 60);
  st.accrued.ticks = 0;
  if (cents <= 0) return;
  const c = toCalendar(Math.max(0, dayOf));
  const w = clientHole(st) ?? latestHole(st) ?? st.past[st.past.length - 1];
  pay(st.ledger, ctx.now, "operating", `Rig crew, fuel and water, ${c.day} ${MONTHS[c.month - 1]} (${hours} h)`, "operating", cents, w ? { wellId: w.id, surveyId: w.surveyId } : undefined);
}

/** The hole being worked (the company's own, or since step 5 a venture's under contract), or the command is refused. */
function well(ctx: Ctx): Well {
  const w = workedHole(S(ctx));
  if (!w) throw new CommandRejected("There is no well being drilled.");
  return w;
}

export const rig: System<Json> = {
  id: "operations",
  initialState: () => ({ ledger: emptyLedger(), accrued: { ticks: 0 }, leases: emptyLeaseBook(), production: emptyProductionBook(), bank: emptyBank(), contract: null, outcome: emptyOutcome(), crew: null, tools: { driveHead: false }, well: null, past: [], samples: [], notebook: [], field: emptyField(), rush: emptyRush(), next: 1 }) as unknown as Json,
  init(ctx) {
    const st = S(ctx);
    st.crew = emptyCrew(ctx.seed);
    refreshCandidates(ctx);
    post(st.ledger, ctx.now, "opening", "Capital paid in", [{ account: "cash", cents: dollarsToCents(STARTING_CASH) }, { account: "equity", cents: -dollarsToCents(STARTING_CASH) }]);
    post(st.ledger, ctx.now, "opening", "Cable-tool rig and tools, owned", [{ account: "equipment", cents: dollarsToCents(RIG_VALUE) }, { account: "equity", cents: -dollarsToCents(RIG_VALUE) }]);
    ctx.schedule(nextMidnight(ctx.now), "company.day");
  },
  events: {
    /** What fieldwork learned that bears on the company's holes: the driller is told. */
    "ops.learn"(ctx, payload) {
      const e = payload as unknown as OperationsState["notebook"][number];
      if (e && (e.kind === "reading" || e.kind === "wellRecord")) S(ctx).notebook.push(e);
    },
    /** The field party's errand is paid for as it sets out; if the money is not there, it stays home. */
    "ops.fieldExpense"(ctx, payload) {
      const st = S(ctx);
      const { cents, memo } = payload as { cents: number; memo: string };
      if (st.outcome.endedAt !== null || available(st) < cents) {
        ctx.schedule(ctx.now, "fieldwork.recall", { message: st.outcome.endedAt !== null ? "The company is finished; the party stays at home." : `The party stays at home: the errand costs ${usd(cents)}, and the company has not got it in hand.` });
        return;
      }
      pay(st.ledger, ctx.now, "fieldwork", memo, "fieldwork", cents);
    },
    "company.day"(ctx) {
      // Rig time is entered in the books once a day, for the day just ended.
      // One event, one fixed order: the day's rig time, the day's oil, then (on the first of
      // the month) the month's settlement.
      flushRigTime(ctx, ctx.now - 1);
      produceDay(ctx);
      rushDay(ctx);
      // Interest accrues daily on the loan, in exact integer units.
      S(ctx).bank.accrued += dayAccrual(debtCents(S(ctx).ledger));
      contractDue(ctx);
      if (toCalendar(ctx.now).day === 1) settleMonth(ctx, ctx.now - 1);
      refreshCandidates(ctx);
      review(ctx);
      ctx.schedule(nextMidnight(ctx.now), "company.day");
    },
    "rush.done"(ctx, payload) {
      rushDone(ctx, String((payload as { id?: string })?.id ?? ""));
    },
    "rush.rigArrives"(ctx) {
      rigArrives(ctx);
    },
    "rig.pulled"(ctx, payload) {
      const st = S(ctx);
      const w = pulling(st);
      if (!w || w.id !== (payload as { wellId?: string })?.wellId) return;
      let cents = 0;
      for (const s of w.strings) {
        if (s.pulled) continue;
        cents += Math.round(s.costCents * (s.damage ? 0 : s.method === "driven" ? SALVAGE.drivenFraction : seatSeals(ctx.seed, w.x, w.y, s.seatFt) ? SALVAGE.sealedFraction : SALVAGE.sandFraction));
        s.pulled = true;
      }
      w.pullingUntil = null;
      // Casing was charged to drilling when it was run; what the pulled pipe fetches comes back there.
      if (cents > 0) receive(st.ledger, ctx.now, "equipment", `Casing pulled from the ${w.name}, sold`, "drilling", cents, { wellId: w.id, surveyId: w.surveyId });
      ctx.emit({ type: "company.notice", severity: "notice", interrupt: true, data: { message: `The casing is out of the ${w.name} and sold for $${(cents / 100).toFixed(2)}. The rig is free.` } });
    },
    "lease.term"(ctx, payload) {
      const st = S(ctx);
      const surveyId = (payload as { surveyId?: string })?.surveyId ?? "";
      const lease = st.leases.leases.find((l) => l.surveyId === surveyId && l.status === "active" && l.expiresAt === ctx.now);
      if (!lease) return;
      const name = surveyById(surveyId)?.name ?? "the";
      const w = activeHole(st);
      // Held by operations: a well being drilled on the lease keeps it.
      if (w && w.surveyId === surveyId) {
        renew(ctx, lease, `The ${name} lease is held by the well being drilled on it.`);
        return;
      }
      // Held by production.
      if (st.production.producers.some((p) => p.surveyId === surveyId)) {
        renew(ctx, lease, `The ${name} lease is held by production.`);
        return;
      }
      const t = askingTerms(surveyById(surveyId)!, printedMap(ctx.seed), news(st));
      if (available(st) >= t.rentalCents) {
        pay(st.ledger, ctx.now, "lease", `Delay rental on the ${name} lease, one year`, "delayRental", t.rentalCents, { surveyId });
        renew(ctx, lease, `Paid $${t.rentalCents / 100} delay rental to keep the ${name} lease another year.`);
        return;
      }
      lease.status = "lapsed";
      notice(ctx, `The ${name} lease has lapsed: the delay rental of $${t.rentalCents / 100} could not be paid.`);
    },
    /** Step 5: an offer not answered within the day lapses; the venture looks elsewhere. */
    "contract.lapse"(ctx, payload) {
      const st = S(ctx);
      if (!st.offer || st.offer.id !== (payload as { id?: string })?.id) return;
      const o = st.offer;
      turnDown(ctx);
      notice(ctx, `No answer from the company: ${o.principal.name} has gone looking for another rig for ${o.operator}'s well.`);
    },
    "rig.tick"(ctx) {
      const st = S(ctx);
      const w = workedHole(st);
      if (!w) return;
      if (w.hired) {
        // Step 4: a hired rig's time is paid from the deposit, not the company's day rate; the deposit ends the hole.
        if (contractRunOut(ctx, w)) return;
      } else {
        // The money is gone when today's rig time can no longer be paid.
        const perTick = dayRateCents(st.crew) / 288;
        if (cashCents(st.ledger) - accruedCents(st) - perTick < 0) {
          flushRigTime(ctx, ctx.now);
          if (w.client && st.client) st.client.withdrawn = true;
          finish(ctx, w, "dry", w.client ? `The money is gone: the company cannot pay its crew, and takes its rig off the ${w.name} at ${Math.round(w.depthFt)} ft.` : `The money is gone. The ${w.name} is abandoned at ${Math.round(w.depthFt)} ft.`);
          return;
        }
        st.accrued.ticks++;
        // Step 5: a venture's hole stops where the venture's money does.
        if (w.client && clientRunOut(ctx, w)) return;
      }
      const before = w.depthFt;
      // Step 5.2: Sunday, the crew rests: work in hand is finished, nothing new is begun (drilling/pace.ts).
      const sunday = isRestDay(toCalendar(ctx.now).weekday);
      const finished = !!w.busy && ctx.now >= w.busy.until;
      if (finished) complete(ctx, w, w.busy!.op);
      // Pipe agreed while the bailer was in the hole, or on a Sunday, is run on the first working tick it can be.
      if (st.crew.agreed && !w.busy && !sunday && w.status === "drilling") doAgreed(ctx, w);
      else if (!finished && !w.busy && holding(w)) {
        if (!w.stopReported) {
          w.stopReported = true;
          w.feeding = false;
          report(ctx, "stopAt", `The ${w.name} has reached ${Math.round(w.depthFt)} ft, where you said to stop. The crew holds; rig time runs on at ${usd(dayRateCents(st.crew))} a day. Drill on (a deeper depth, or none), or plug the hole.`, true);
        }
      }
      else if (!finished && !w.busy && w.status === "drilling" && !sunday) {
        // Step 5.2: rig, engine and boiler break down now and then while the rig works: the driller has it, or
        // the player feeds or drives (a rig nobody works stands, and does not wear).
        const working = w.auto || w.feeding || !!w.drive;
        if (working && ctx.random("rig:breakdown") < BREAKDOWN.perWorkingDay / (MINUTES_PER_DAY / TICK_MINUTES)) {
          const b = breakdownOf(ctx.random("rig:breakdown:what"), ctx.random("rig:breakdown:hours"));
          w.busy = { op: "repair", until: ctx.now + b.minutes, what: b.what };
          w.feeding = false;
          report(ctx, "breakdown", `${b.what}: the rig is down about ${Math.round(b.minutes / 60)} hours.`, false);
        } else (w.drive ? driveTick : drill)(ctx, w);
      }
      if (!sunday) {
        guard(ctx, w, before);
        consult(ctx, w);
      }
      if (w.status === "drilling") reckonMoney(ctx, w);
      // complete() and drill() may have ended the well; re-read its status.
      const status = w.status as Well["status"];
      if (status !== "gusher" && status !== "dry") ctx.schedule(ctx.now + TICK_MINUTES, "rig.tick");
    },
  },
  commands: guarded({
    "rig.spud"(ctx, c: Command) {
      const st = S(ctx);
      if (activeHole(st)) throw new CommandRejected("You already have a well going.");
      const p = c.payload as { x?: unknown; y?: unknown };
      if (typeof p?.x !== "number" || typeof p?.y !== "number") throw new CommandRejected("Choose a place to drill.");
      const survey = SURVEYS.find((s) => insidePoly(s.poly, p.x as number, p.y as number));
      if (!survey) throw new CommandRejected("Drill on surveyed land.");
      if (!activeLease(st.leases, survey.id, ctx.now)) throw new CommandRejected(`You hold no lease on the ${survey.name} survey. Lease it first.`);
      if (!st.bank.rigOwned) throw new CommandRejected("The company owns no rig. Buy a used one first.");
      const job = rigJob(st);
      rigHeld(st, job);
      if (job.kind === "pulling") throw new CommandRejected("The rig is pulling casing from the last hole.");
      if (job.kind === "contract") throw new CommandRejected(`The rig is out on contract until ${toCalendar(job.until).day} ${MONTHS[toCalendar(job.until).month - 1]}.`);
      if (available(st) < dollarsToCents(COSTS.rigUp)) throw new CommandRejected(`Raising a derrick costs $${COSTS.rigUp}. You have $${Math.floor(available(st) / 100)}.`);
      const n = holesBegun(st) + 1;
      pay(st.ledger, ctx.now, "drilling", `Derrick raised for the ${survey.name} No. ${n}`, "drilling", dollarsToCents(COSTS.rigUp), { wellId: `ours-${n}`, surveyId: survey.id });
      const hole = beginHole(st, {
        id: `ours-${n}`, name: `${survey.name} No. ${n}`, x: p.x, y: p.y, surveyId: survey.id, spudAt: ctx.now,
        status: "rigging", depthFt: 0, reachFt: 1, fillFt: 0, sharp: 1, casedFt: 0, openSandFt: 0,
        feeding: false, auto: false, busy: null, lastBailFt: 0, rop: 0, contact: 0, idleTicks: 0, lowFundsWarned: false, strings: [], leakFt: 0, waterFt: [], driller: st.crew.driller.id, fishCount: 0, drive: null, collapse: null, lastInflow: 0, lastBailAt: ctx.now, sandInFt: 0,
      });
      (st.crew.records[st.crew.driller.id] ??= emptyRecord()).wells++;
      startOp(ctx, hole, "rigup");
      ctx.schedule(ctx.now + TICK_MINUTES, "rig.tick");
    },
    "lease.take"(ctx, c: Command) {
      const st = S(ctx);
      const p = c.payload as { surveyId?: string; offer?: string };
      const survey = surveyById(p?.surveyId ?? "");
      if (!survey) throw new CommandRejected("No such survey.");
      if (activeLease(st.leases, survey.id, ctx.now)) throw new CommandRejected(`You already hold the ${survey.name} lease.`);
      const rival = rivalHolder(st.rush, survey.id, ctx.now);
      if (rival) throw new CommandRejected(`${cap1(rival.operator)} holds the ${survey.name} lease.`);
      const lower = p.offer === "lower";
      const t = askingTerms(survey, printedMap(ctx.seed), news(st));
      if (lower && (st.leases.refusedUntil[survey.id] ?? -1) > ctx.now) throw new CommandRejected(`The owner has already refused a lower offer. The asking bonus is $${t.askingCents / 100}.`);
      const cents = lower ? t.lowerCents : t.askingCents;
      if (available(st) < cents) throw new CommandRejected(`The bonus is $${cents / 100}. You have $${Math.floor(available(st) / 100)}.`);
      if (lower && !ownerAccepts(ctx.seed, survey.id)) {
        st.leases.refusedUntil[survey.id] = ctx.now + REFUSAL_DAYS * MINUTES_PER_DAY;
        notice(ctx, `${survey.owner} refused $${cents / 100} for the ${survey.name} survey. The asking bonus stands at $${t.askingCents / 100}.`);
        return;
      }
      pay(st.ledger, ctx.now, "lease", `Lease bonus, ${survey.name} survey (${survey.acres} acres)`, "leaseBonus", cents, { surveyId: survey.id });
      const expiresAt = termEnd(ctx.now);
      st.leases.leases.push({ surveyId: survey.id, signedAt: ctx.now, expiresAt, acres: survey.acres, bonusCents: cents, royalty: t.royalty, status: "active", renewals: 0 });
      ctx.schedule(expiresAt, "lease.term", { surveyId: survey.id });
      notice(ctx, `Leased the ${survey.name} survey for $${cents / 100}: one year, one-eighth royalty to ${survey.owner}.`);
    },
    "bank.borrow"(ctx, c: Command) {
      const st = S(ctx);
      const cents = (c.payload as { cents?: unknown })?.cents;
      if (typeof cents !== "number" || !Number.isSafeInteger(cents) || cents <= 0 || cents % BORROW_STEP_CENTS !== 0) throw new CommandRejected("Borrow in steps of $50.");
      if (st.bank.lien) throw new CommandRejected("The bank will lend nothing more until the old loan is cleared.");
      const room = creditLimitCents(st.bank, st.production, oilPriceCents(ctx.now)) - debtCents(st.ledger);
      if (cents > room) throw new CommandRejected(room > 0 ? `The bank will lend up to $${room / 100} more.` : "The bank will lend nothing more on what the company owns.");
      receive(st.ledger, ctx.now, "bank", `Loan from the First National Bank of Beaumont`, "loan", cents);
      notice(ctx, `Borrowed $${cents / 100} at ${RATE_PERCENT}% a year. Interest is due at each month's end.`);
    },
    "bank.repay"(ctx, c: Command) {
      const st = S(ctx);
      const want = (c.payload as { cents?: unknown })?.cents;
      if (typeof want !== "number" || !Number.isSafeInteger(want) || want <= 0) throw new CommandRejected("Repay a sum in whole cents.");
      const cents = Math.min(want, debtCents(st.ledger), Math.max(0, available(st)));
      if (cents <= 0) throw new CommandRejected(debtCents(st.ledger) <= 0 ? "The company owes the bank nothing." : "There is no cash to repay with.");
      pay(st.ledger, ctx.now, "bank", "Repaid to the bank", "loan", cents);
      if (debtCents(st.ledger) === 0) st.bank.lien = false;
      notice(ctx, debtCents(st.ledger) === 0 ? "The loan is paid off." : `Repaid $${(cents / 100).toFixed(2)}.`);
    },
    "company.buyRig"(ctx) {
      const st = S(ctx);
      if (st.bank.rigOwned) throw new CommandRejected("The company already owns a rig.");
      if (available(st) < dollarsToCents(USED_RIG_PRICE)) throw new CommandRejected(`A used rig costs $${USED_RIG_PRICE}.`);
      pay(st.ledger, ctx.now, "equipment", "Used cable-tool rig and tools, bought", "equipment", dollarsToCents(USED_RIG_PRICE));
      st.bank.rigOwned = true;
      st.bank.rigBookCents = dollarsToCents(USED_RIG_PRICE);
      notice(ctx, "The company owns a rig again.");
    },
    "company.sellRig"(ctx) {
      const st = S(ctx);
      if (!st.bank.rigOwned) throw new CommandRejected("The company owns no rig to sell.");
      rigHeld(st, rigJob(st));
      if (rigJob(st).kind === "contract") throw new CommandRejected("The rig is out on contract. It can be sold when it is back.");
      // Step 5.1: what the company's own rig is doing decides it (a contractor's rig on the company's hole does not).
      if (rigJob(st).kind === "own") throw new CommandRejected(`The rig is at work on the ${activeHole(st)!.name}. Finish or abandon the hole first.`);
      if (pulling(st)) throw new CommandRejected("The rig is pulling casing. It can be sold when that is done.");
      const toLoan = Math.min(dollarsToCents(RIG_RESALE), debtCents(st.ledger));
      const book = st.bank.rigBookCents;
      disposeOfRig(st, ctx.now, "equipment", `Rig and tools sold in Beaumont for $${RIG_RESALE}`, toLoan);
      if (debtCents(st.ledger) === 0) { st.bank.lien = false; st.bank.strikes = 0; }
      notice(ctx, `The rig and tools are sold for $${RIG_RESALE} (on the books at $${book / 100}).${toLoan > 0 ? ` $${(toLoan / 100).toFixed(2)} went to the bank first.` : ""} A used rig costs $${USED_RIG_PRICE} to buy back.`);
      review(ctx);
    },
    "company.contract"(ctx) {
      const st = S(ctx);
      if (!st.bank.rigOwned) throw new CommandRejected("Contract drilling needs a rig. Buy a used one first.");
      rigHeld(st, rigJob(st));
      if (rigJob(st).kind === "contract") throw new CommandRejected("The rig is already out on contract.");
      // Step 5.1: the company's own rig must be free; a contractor's rig on the company's hole leaves it so.
      if (rigJob(st).kind === "own") throw new CommandRejected("The rig is busy on the company's own well.");
      if (pulling(st)) throw new CommandRejected("The rig is pulling casing from the last hole.");
      const p = positionOf(st, ctx.seed, ctx.now);
      if (!contractOffered(p)) throw new CommandRejected("Contract work is for lean times. With money for a real attempt of your own, drill it.");
      if (available(st) < dollarsToCents(CONTRACT_WAGES)) throw new CommandRejected(`The crew's wages and fuel for the month come to $${CONTRACT_WAGES}, paid before the rig moves.`);
      pay(st.ledger, ctx.now, "operating", `Crew wages and fuel for a month's contract drilling`, "operating", dollarsToCents(CONTRACT_WAGES));
      st.contract = { until: nextMidnight(ctx.now) + (CONTRACT_DAYS - 1) * MINUTES_PER_DAY };
      notice(ctx, `The rig is out on contract for ${CONTRACT_DAYS} days. The operator pays $${CONTRACT_PAY} when the job is done.`);
    },
    "prod.choke"(ctx, c: Command) {
      const st = S(ctx);
      const p = c.payload as { wellId?: unknown; open?: unknown };
      const well = st.production.producers.find((x) => x.wellId === p?.wellId);
      if (!well) throw new CommandRejected("That is not one of the company's producing wells.");
      const open = typeof p?.open === "number" ? p.open : NaN;
      if (![0, 0.25, 0.5, 0.75, 1].includes(open)) throw new CommandRejected("A well is set open, three-quarters, half, a quarter, or shut in.");
      const h = (st.haul ??= newHaulState());
      if (h.contract) throw new CommandRejected(`The standing contract hauls up to ${h.contract.bblPerWellDay} bbl a day from each well until ${formatDay(h.contract.until)}. End it to set your own rates.`);
      if (open === 1) delete h.choke[well.wellId]; else h.choke[well.wellId] = open;
      notice(ctx, open === 0 ? `The ${well.name} is shut in. Its oil stays in the ground, where a neighbour's well on the same pool may draw it.` : open === 1 ? `The ${well.name} is opened up.` : `The ${well.name} is pinched in to ${open === 0.75 ? "three-quarters" : open === 0.5 ? "half" : "a quarter"} of what it will flow.`);
    },
    "prod.ship"(ctx, c: Command) {
      const st = S(ctx);
      const p = c.payload as { wellId?: unknown; by?: unknown };
      const well = st.production.producers.find((x) => x.wellId === p?.wellId);
      if (!well) throw new CommandRejected("That is not one of the company's producing wells.");
      if (p?.by !== "line" && p?.by !== "teams") throw new CommandRejected("Oil goes by the line or by the teams.");
      const h = (st.haul ??= newHaulState());
      if (h.contract) throw new CommandRejected("The standing teamster contract hauls every well's oil until it ends.");
      const line = lineFor(h.lines, well.x, well.y);
      if (p.by === "line" && !line) throw new CommandRejected(`No purchaser's line reaches the ${well.name}.`);
      if (p.by === "teams") (h.byTeams ??= {})[well.wellId] = true;
      else if (h.byTeams) delete h.byTeams[well.wellId];
      notice(ctx, p.by === "teams" ? `The ${well.name}'s oil goes by the teams.` : `The ${well.name}'s oil runs to ${line!.name}'s line.`);
    },
    "haul.endContract"(ctx) {
      const st = S(ctx);
      if (!st.haul?.contract) throw new CommandRejected("There is no standing contract.");
      st.haul.contract = null;
      notice(ctx, "The standing teamster contract is ended. The field's teams now haul at the going rate.");
    },
    "prod.cap"(ctx) {
      const st = S(ctx);
      const w = latestHole(st);
      if (!w || w.status !== "gusher") throw new CommandRejected("There is no gusher to cap.");
      if (!w.outcome?.startsWith("OIL")) throw new CommandRejected("Gas has no buyer in 1890. There is nothing to sell.");
      if (st.production.producers.some((p) => p.wellId === w.id)) throw new CommandRejected("That well is already capped and selling.");
      if (available(st) < dollarsToCents(CAP_COST)) throw new CommandRejected(`Capping the well costs $${CAP_COST}.`);
      // The well is opened on the oil at its bottom: its flow and its tank are the ground's (hidden).
      openTap(st.field, ctx.seed, w.id, w.x, w.y, w.depthFt);
      pay(st.ledger, ctx.now, "production", `Capping the ${w.name}`, "drilling", dollarsToCents(CAP_COST), { wellId: w.id, surveyId: w.surveyId });
      const cut = waterCut(openWaterSands(ctx, w, w.depthFt));
      st.production.producers.push({ wellId: w.id, name: w.name, surveyId: w.surveyId, x: w.x, y: w.y, since: ctx.now, firstDayBbl: 0, cumBbl: 0, monthBbl: 0, lastDayBbl: 0, waterCut: cut, months: [] });
      if (cut > 0) recordOf(st, w).wet++;
      if (cut > 0) report(ctx, "wet", `Water comes up with the oil: about ${cut > 0.5 ? "half" : "a third"} of what flows from the ${w.name} is water from sands above the pay that no casing shuts off.`, false);
      const h = st.haul;
      notice(ctx, h?.contract
        ? `The ${w.name} is capped. Under the standing contract, teamsters haul up to ${h.contract.bblPerWellDay} barrels a day from it at ${h.contract.centsPerBbl}¢.`
        : `The ${w.name} is capped. Its oil goes to the railhead by the field's teams, about ${Math.round(baseRateCents(w.x, w.y) * (h?.last.factor ?? 1))}¢ a barrel from here.`);
      if (st.outcome.firstOilAt === null) {
        st.outcome.firstOilAt = ctx.now;
        st.outcome.firstOilWell = w.name;
        ctx.emit({ type: "company.milestone", severity: "notice", interrupt: true, data: { kind: "firstOil", wellId: w.id, message: `The ${w.name} is the company's first producing well.` } });
      }
    },
    "lease.release"(ctx, c: Command) {
      const st = S(ctx);
      const surveyId = (c.payload as { surveyId?: string })?.surveyId ?? "";
      const lease = activeLease(st.leases, surveyId, ctx.now);
      if (!lease) throw new CommandRejected("You hold no lease there.");
      const w = activeHole(st);
      if (w && w.surveyId === surveyId) throw new CommandRejected("You are drilling on that lease.");
      if (st.production.producers.some((p) => p.surveyId === surveyId)) throw new CommandRejected("A producing well holds that lease.");
      lease.status = "released";
      notice(ctx, `Released the ${surveyById(surveyId)?.name ?? ""} lease.`);
    },
    "rig.feed"(ctx, c: Command) {
      const w = well(ctx);
      noHands(w);
      w.feeding = (c.payload as { on?: unknown })?.on === true && w.status === "drilling" && !w.busy && !w.auto;
    },
    "rig.auto"(ctx, c: Command) {
      const w = well(ctx);
      noHands(w);
      w.auto = (c.payload as { on?: unknown })?.on === true;
      w.feeding = false;
    },
    "rig.stopAt"(ctx, c: Command) {
      const st = S(ctx);
      const w = activeHole(st);
      if (!w || w.hired || w.client || (w.status !== "drilling" && w.status !== "rigging" && w.status !== "stuck")) throw new CommandRejected("There is no hole of the company's going.");
      const ft = (c.payload as { ft?: unknown } | null)?.ft ?? null;
      if (ft !== null && (typeof ft !== "number" || !Number.isFinite(ft) || ft < 1 || ft > MAX_DEPTH_FT)) throw new CommandRejected(`A depth in feet, up to ${MAX_DEPTH_FT}.`);
      if (typeof ft === "number" && ft <= w.depthFt) throw new CommandRejected(`The hole is already ${Math.round(w.depthFt)} ft deep. Choose a deeper depth.`);
      w.stopAtFt = ft === null ? null : Math.round(ft);
      w.stopReported = false;
      w.shortWarned = false;
      notice(ctx, ft === null ? `The ${w.name} will be drilled on with no depth set.` : `The crew will stop the ${w.name} at ${Math.round(ft)} ft and hold for your word.`);
    },
    "rig.bail"(ctx) {
      const w = well(ctx);
      noHands(w);
      if (w.busy || w.status !== "drilling" || w.drive) throw new CommandRejected("Not now.");
      startOp(ctx, w, "bail");
    },
    "rig.dress"(ctx) {
      const w = well(ctx);
      noHands(w);
      if (w.busy || w.status !== "drilling" || w.drive) throw new CommandRejected("Not now.");
      startOp(ctx, w, "dress");
    },
    "rig.case"(ctx) {
      const w = well(ctx);
      operatorsCall(ctx, w, "pipe");
      if (!afterThisJob(ctx, w, "case")) caseNow(ctx, w);
    },
    "rig.drive"(ctx) {
      const w = well(ctx);
      operatorsCall(ctx, w, "pipe");
      if (!afterThisJob(ctx, w, "drive")) driveNow(ctx, w);
    },
    "rig.setDrive"(ctx) {
      const w = well(ctx);
      operatorsCall(ctx, w, "pipe");
      if (!w.drive || w.busy || w.status !== "drilling") throw new CommandRejected("No pipe is being driven.");
      setDrive(ctx, w, false);
    },
    "rig.driveOn"(ctx) {
      const w = well(ctx);
      operatorsCall(ctx, w, "pipe");
      if (!w.drive?.refused) throw new CommandRejected("The pipe is still going down.");
      w.drive.pounding = true;
      if (S(ctx).crew.pending?.kind === "setdrive") decline(ctx, S(ctx).crew.pending!);
    },
    "company.buyDriveHead"(ctx) {
      if (S(ctx).tools.driveHead) throw new CommandRejected("The company has a drive head already.");
      buyDriveHead(ctx);
      notice(ctx, `The company owns a drive head and clamps, for driving pipe ($${DRIVE.headCents / 100}).`);
    },
    "crew.accept"(ctx, c: Command) {
      const st = S(ctx);
      const r = st.crew.pending;
      if (!r || r.id !== (c.payload as { id?: number })?.id) throw new CommandRejected("He has nothing waiting on you.");
      const w = well(ctx);
      // Step 5.2: agreed on a Sunday, pipe is run first thing Monday; a fishing job waits for Monday's order.
      if (restDay(ctx) && (r.kind === "case" || r.kind === "drive") && w.status === "drilling" && !w.drive) {
        st.crew.agreed = { kind: r.kind, wellId: w.id };
        st.crew.pending = null;
        note(ctx, w.id, "acted", `${r.kind === "case" ? "Running the pipe" : "Driving the pipe"} on Monday, when the crew is back.`);
        return;
      }
      if (restDay(ctx) && r.kind === "fish") throw new CommandRejected(SUNDAY_WORDS);
      // Agreed while the bailer is in the hole: he does it as soon as it is out. Otherwise, if it
      // cannot be done, the advice stays where it was, waiting on you.
      if ((r.kind === "case" || r.kind === "drive") && afterThisJob(ctx, w, r.kind)) { st.crew.pending = null; return; }
      if (r.kind === "case") caseNow(ctx, w);
      else if (r.kind === "drive") { buyDriveHead(ctx); driveNow(ctx, w); }
      else if (r.kind === "setdrive") { if (!w.drive) throw new CommandRejected("No pipe is being driven."); setDrive(ctx, w, false); }
      else if (r.kind === "fish") fishNow(ctx, w);
      else finish(ctx, w, "dry", r.kind === "quit" ? `The ${w.name} is plugged at ${Math.round(w.depthFt)} ft to save the company's money.` : r.kind === "decide" ? `The ${w.name} is plugged at ${Math.round(w.depthFt)} ft: the company chose to keep its money.` : r.kind === "stalled" ? `The ${w.name} is plugged and abandoned at ${Math.round(w.depthFt)} ft, where no hole could be made.` : `The ${w.name} is plugged and abandoned at ${Math.round(w.depthFt)} ft.`);
      st.crew.pending = null;
      note(ctx, w.id, "acted", r.kind === "case" ? "Running the pipe, as agreed." : r.kind === "drive" ? "Putting the drive head on, as agreed." : r.kind === "setdrive" ? "Setting it here, as agreed." : r.kind === "fish" ? (w.collapse ? "Rigging the swage, as agreed." : "Rigging the jars, as agreed.") : "Plugging the hole, as agreed.");
    },
    "crew.decline"(ctx, c: Command) {
      const st = S(ctx);
      const r = st.crew.pending;
      if (!r || r.id !== (c.payload as { id?: number })?.id) throw new CommandRejected("He has nothing waiting on you.");
      decline(ctx, r);
    },
    "crew.hire"(ctx, c: Command) {
      const st = S(ctx);
      const id = (c.payload as { id?: string })?.id;
      const man = st.crew.candidates.find((d) => d.id === id);
      if (!man) throw new CommandRejected("That man is not looking for work.");
      // Step 5.1: the company's man is in the middle of a job only on its own rig (its own hole, a venture's, or pulling pipe).
      const job = rigJob(st);
      if (job.kind === "own" || job.kind === "client" || job.kind === "pulling") throw new CommandRejected("A driller is not changed in the middle of a job. Hire him between wells.");
      // Today's rig time is paid at the old man's rate before the new one starts.
      flushRigTime(ctx, ctx.now);
      const old = st.crew.driller;
      st.crew.driller = man;
      st.crew.candidates = st.crew.candidates.filter((d) => d.id !== man.id);
      st.crew.records[man.id] ??= emptyRecord();
      // Advice from a contractor's man on a hired hole is his, not the company's driller's: it stands.
      if (!activeHole(st)?.hired) st.crew.pending = null;
      st.crew.declined = {};
      notice(ctx, `${man.name} is the company's driller now, at $${(man.wageCents / 100).toFixed(2)} a day. ${old.name} has gone.`);
    },
    "crew.orders"(ctx, c: Command) {
      const st = S(ctx);
      const p = c.payload as { authority?: unknown; budgetCents?: unknown };
      if (p?.authority !== "ask" && p?.authority !== "judgement") throw new CommandRejected("Ask first, or use his judgement.");
      const budget = p.budgetCents ?? st.crew.orders.budgetCents;
      if (typeof budget !== "number" || !Number.isSafeInteger(budget) || budget < 0 || budget > 100_000) throw new CommandRejected("A monthly budget in whole cents, up to $1,000.");
      st.crew.orders.authority = p.authority;
      st.crew.orders.budgetCents = budget;
      notice(ctx, p.authority === "ask" ? `${st.crew.driller.name} will ask before spending the company's money.` : `${st.crew.driller.name} may spend up to $${budget / 100} a month on his own judgement.`);
    },
    "rig.pull"(ctx) {
      const st = S(ctx);
      const r = pullReckoning(st);
      if (!r) throw new CommandRejected("There is no casing to pull from a dead hole.");
      if (!st.bank.rigOwned) throw new CommandRejected("Pulling casing needs a rig.");
      if (available(st) < r.costCents) throw new CommandRejected(`Pulling the casing takes rig time worth $${Math.ceil(r.costCents / 100)}.`);
      const w = latestHole(st)!;
      const days = pullDays(w.strings);
      pay(st.ledger, ctx.now, "operating", `Rig crew pulling casing from the ${w.name}, ${days} day${days > 1 ? "s" : ""}`, "operating", r.costCents, { wellId: w.id, surveyId: w.surveyId });
      w.pullingUntil = ctx.now + days * MINUTES_PER_DAY;
      ctx.schedule(w.pullingUntil, "rig.pulled", { wellId: w.id });
      notice(ctx, `The crew is pulling the casing from the ${w.name}: ${days} day${days > 1 ? "s" : ""}.`);
    },
    "rig.fish"(ctx) {
      const w = well(ctx);
      if (byFoot(w)) throw new CommandRejected(`Drilled by the foot, fishing is ${drillerOf(ctx, w).name}'s call and the contractor's cost.`);
      if (w.client?.form === "day") operatorsCall(ctx, w, "fishing");
      fishNow(ctx, w);
    },
    "rig.abandon"(ctx) {
      const w = well(ctx);
      if (byFoot(w) && (w.status === "stuck" || w.collapse)) throw new CommandRejected(`Drilled by the foot, whether the stuck hole is lost is ${drillerOf(ctx, w).name}'s call.`);
      if (w.client) {
        // By the foot a stuck hole is the company's to give up (it earns nothing); otherwise the rig is taken off it.
        if (w.client.form === "day" && (w.status === "stuck" || w.collapse)) operatorsCall(ctx, w, "fishing");
        if (w.client.form === "footage" && (w.status === "stuck" || w.collapse)) { finish(ctx, w, "dry", `The company has given the ${w.name} up as lost at ${Math.round(w.depthFt)} ft. Drilled by the foot, the hole earns it nothing.`); return; }
        throw new CommandRejected("It is the venture's hole: take the rig off it, or drill on.");
      }
      finish(ctx, w, "dry", `The ${w.name} is plugged and abandoned at ${Math.round(w.depthFt)} ft.`);
    },
    /** Step 5: put the company's rig out for hire to the field's ventures, on these terms (or take it off the market). */
    "contract.forHire"(ctx, c: Command) {
      const st = S(ctx);
      const form = (c.payload as { form?: unknown })?.form;
      if (form !== "footage" && form !== "day" && form !== null) throw new CommandRejected("By the foot, by the day, or not for hire.");
      if (form === null) {
        if (!st.forHire) throw new CommandRejected("The rig is not for hire.");
        if (st.offer) turnDown(ctx);
        st.forHire = null;
        notice(ctx, "The company's rig is no longer for hire.");
        return;
      }
      if (!st.bank.rigOwned) throw new CommandRejected("The company owns no rig to put out for hire.");
      if (st.offer) throw new CommandRejected(`${st.offer.principal.name} is waiting on your answer first.`);
      // The rig's place among the idle is a newcomer's, from when it was first put out; changing the terms keeps it.
      st.forHire = st.forHire ? { ...st.forHire, form } : { form, since: ctx.now, after: (st.rush.contractors ?? []).length };
      notice(ctx, `The company's rig is for hire ${form === "footage" ? `by the foot, at ${usd(CONTRACT.footageCents)}` : `by the day, at ${usd(CONTRACT.dayRateCents)}`}, when it stands idle: the field's ventures will ask in their turn.`);
      hireIdleRigs(ctx);
    },
    /** Step 5: take the job offered. */
    "contract.accept"(ctx) {
      const st = S(ctx);
      const o = st.offer;
      if (!o) throw new CommandRejected("No one is asking for the rig.");
      if (activeHole(st)) throw new CommandRejected("A contractor's rig is drilling the company's own hole: the company takes one hole at a time until it is done.");
      if (!st.bank.rigOwned || rigJob(st).kind !== "idle") throw new CommandRejected("The rig is not free to take the job.");
      engageClient(ctx, o);
    },
    /** Step 5: turn the job down (the venture keeps its place in line, and looks for another rig). */
    "contract.decline"(ctx) {
      const st = S(ctx);
      const o = st.offer;
      if (!o) throw new CommandRejected("No one is asking for the rig.");
      turnDown(ctx);
      notice(ctx, `The company has turned down ${o.operator}'s well. ${o.principal.name} will look for another rig.`);
    },
    /** Step 5: take the company's rig off a venture's hole before it is done (by the foot it earns nothing; by the day, the days run). */
    "contract.withdraw"(ctx) {
      const st = S(ctx);
      const w = clientHole(st);
      if (!w || !st.client) throw new CommandRejected("The rig is not on a venture's hole.");
      st.client.withdrawn = true;
      finish(ctx, w, "dry", `The company has taken its rig off the ${w.name} at ${Math.round(w.depthFt)} ft.${w.client!.form === "footage" ? " By the foot, an unfinished hole earns it nothing." : ""}`);
    },
    /** Step 4: hire an idle contractor's rig for a well here, setting the hole's money aside as a deposit. */
    "hire.engage"(ctx, c: Command) {
      const st = S(ctx);
      const p = c.payload as { x?: unknown; y?: unknown; contractorId?: unknown; depositCents?: unknown };
      const survey = hireSite(ctx, p);
      const deposit = depositOf(p);
      const rig = (st.rush.contractors ?? []).find((k) => k.id === p.contractorId);
      if (!rig || rig.left) throw new CommandRejected("That contractor's rig is not in the county.");
      if (rig.wellId !== null) throw new CommandRejected(`${cap1(rig.name)}'s rig is at work. Wait for a rig instead, in your turn.`);
      if (available(st) < dollarsToCents(COSTS.rigUp) + deposit) throw new CommandRejected(`A derrick ($${COSTS.rigUp}) and the deposit ($${Math.ceil(deposit / 100)}) come to more than the company has.`);
      engageHired(ctx, rig, survey.id, p.x as number, p.y as number, deposit);
    },
    /** Step 4: take a place in the queue for the next rig free (no priority over other operators). */
    "hire.wait"(ctx, c: Command) {
      const st = S(ctx);
      const p = c.payload as { x?: unknown; y?: unknown; depositCents?: unknown };
      const survey = hireSite(ctx, p);
      const deposit = depositOf(p);
      const r = st.rush;
      if ((r.waiting ?? []).some((v) => v.company)) throw new CommandRejected("The company is already waiting for a rig.");
      if (available(st) < dollarsToCents(COSTS.rigUp) + deposit) throw new CommandRejected(`A derrick ($${COSTS.rigUp}) and the deposit ($${Math.ceil(deposit / 100)}) come to more than the company has.`);
      if (idleRig(r.contractors ?? [])) throw new CommandRejected("A rig stands idle: hire it.");
      (r.waiting ??= []).push({ id: `vt-${r.next++}`, operator: "the company", surveyId: survey.id, x: p.x as number, y: p.y as number, since: ctx.now, company: { depositCents: deposit } });
      notice(ctx, `The company is waiting for a rig for the ${survey.name} survey: ${r.waiting.length === 1 ? "first in line" : `${r.waiting.length - 1} ahead of it`}.`);
    },
    "hire.cancel"(ctx) {
      const r = S(ctx).rush;
      const before = r.waiting?.length ?? 0;
      r.waiting = (r.waiting ?? []).filter((v) => !v.company);
      if (r.waiting.length === before) throw new CommandRejected("The company is not waiting for a rig.");
      notice(ctx, "The company has given up its place in the line for a rig.");
    },
    /** Step 4: set more money aside, so the hired rig can go deeper (by the foot) or on longer (by the day). */
    "hire.extend"(ctx, c: Command) {
      const st = S(ctx);
      const w = well(ctx);
      if (!w.hired) throw new CommandRejected("The company's own rig is on this well.");
      const cents = depositOf(c.payload as { depositCents?: unknown }, 1);
      if (available(st) < cents) throw new CommandRejected(`The company has $${Math.floor(available(st) / 100)}.`);
      post(st.ledger, ctx.now, "drilling", `More set aside with ${hiredBy(st, w)?.name ?? "the contractor"} for the ${w.name}`, [{ account: "deposit", cents }, { account: "cash", cents: -cents }], { wellId: w.id, surveyId: w.surveyId });
      w.hired.depositCents += cents;
      Object.assign(w.hired, depositLimits(w.hired.depositCents, w.hired.form), { warned: false });
      notice(ctx, w.hired.form === "footage" ? `The ${w.name} may now go to ${w.hired.limitFt} ft by the foot.` : `The ${w.name} may now run ${w.hired.limitDays} days by the day.`);
    },
  }),
};

/** Every company command: refused once the campaign has ended; the position reviewed after. */
/** Step 5.2: the commands that set the crew to work; refused on Sunday. */
const SUNDAY_WORK = new Set(["rig.bail", "rig.dress", "rig.case", "rig.drive", "rig.driveOn", "rig.fish"]);
const restDay = (ctx: Ctx) => isRestDay(toCalendar(ctx.now).weekday);

function guarded(commands: Record<string, (ctx: Ctx, c: Command) => void>): Record<string, (ctx: Ctx, c: Command) => void> {
  const out: Record<string, (ctx: Ctx, c: Command) => void> = {};
  for (const [type, fn] of Object.entries(commands)) {
    out[type] = (ctx, c) => {
      if (S(ctx).outcome.endedAt !== null) throw new CommandRejected("The company is finished. Start a new campaign from the Campaign menu.");
      // Step 5.2: on Sunday the crew rests: no work is begun by the player's order either.
      // (A contractor's crew on a hired hole answers for its own tools: that refusal is the truer one.)
      if (SUNDAY_WORK.has(type) && restDay(ctx) && !workedHole(S(ctx))?.hired) throw new CommandRejected(SUNDAY_WORDS);
      fn(ctx, c);
      review(ctx);
    };
  }
  return out;
}
