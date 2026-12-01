/**
 * The one plain next step the plate offers. Every recommendation is drawn from the company's
 * recovery paths (sim/company/recovery.ts), so the game never advises something the company
 * cannot actually do: no "borrow" without credit, no "drill again" without the money.
 */
import { CONTRACT_DAYS, CONTRACT_PAY, CONTRACT_WAGES, USED_RIG_PRICE, CAP_COST, type KnowledgeView, type OperationsView, type RecoveryPath } from "../sim";

export interface AdviceInput {
  ops: OperationsView;
  paths: RecoveryPath[];
  knowledge: Pick<KnowledgeView, "evidence" | "task">;
  formatDate: (t: number) => string;
  surveyName: (id: string) => string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const usd = (cents: number) => "$" + Math.ceil(cents / 100).toLocaleString("en-US");
const borrowing = (cents: number) => (cents > 0 ? `, borrowing ${usd(cents)} from the bank (the books)` : "");

/**
 * The next step, in full. `lead: false` leaves out a line that only consoles or explains ("A dry hole
 * still teaches you the ground."), for the map's card, which has room for the instruction alone.
 */
export function nextStep({ ops, paths, knowledge, formatDate, surveyName }: AdviceInput, { lead: withLead = true } = {}): string {
  if (ops.outcome.ended) return "The company is finished. Start a new campaign from the Campaign menu.";
  const w = ops.well;
  const find = <K extends RecoveryPath["kind"]>(kind: K) => paths.find((p): p is Extract<RecoveryPath, { kind: K }> => p.kind === kind);

  // Step 5: an offer waiting on the company's answer, and the company's rig on a venture's hole.
  const offer = ops.contracting.offer;
  if (offer) return `${offer.principal.name} is asking for the company's rig, for ${offer.operator}'s well. He wants an answer by ${formatDate(offer.until)}.`;
  const job = ops.contracting.client;
  if (job && (job.hole.status === "rigging" || job.hole.status === "drilling" || job.hole.status === "stuck")) {
    const terms = job.form === "footage" ? `by the foot, as deep as ${(job.limitFt ?? 0).toLocaleString("en-US")} ft` : `by the day, for as long as ${job.limitDays} days`;
    return `The company's rig is drilling ${job.operator}'s well for ${job.principal.name}, ${terms}. Go to the rig to work the line, or take the rig off the job.`;
  }
  // Step 4: a contractor's rig on the company's hole: its driller, its terms.
  const hired = w?.hired ? ops.rush.contractors?.find((c) => c.id === w.hired!.contractor) : undefined;
  const man = hired?.driller ?? ops.crew.driller;
  if (ops.crew.pending && w?.id === ops.crew.pending.wellId) return `${man.name} has a recommendation waiting at the rig.`;
  if (w?.hired && (w.status === "rigging" || w.status === "drilling" || w.status === "stuck")) {
    const who = hired?.name ?? "The contractor";
    const terms = w.hired.form === "footage" ? `by the foot, to ${(w.hired.limitFt ?? 0).toLocaleString("en-US")} ft` : `by the day, for ${w.hired.limitDays} days`;
    if (w.status === "rigging") return `${cap(who)}'s derrick is going up. ${man.name} will make hole ${terms}.`;
    if (w.status === "stuck") return w.hired.form === "footage" ? `The tools are stuck. ${man.name} decides whether to fish or give the hole up: by the foot, that is the contractor's loss, not the company's.` : `The tools are stuck, by the day: every day fishing is the company's. Go to the rig.`;
    return `${man.name} is making hole with ${who}'s rig, ${terms}. Go to the rig to set pipe, set more money aside, or stop.`;
  }
  if (w && w.status === "rigging") return w.auto ? "The derrick is going up. The driller will start making hole when it is." : "The derrick is going up. Let the driller take over, or go to the rig and drill by hand.";
  if (w && w.status === "stuck") return "The tools are stuck. Go to the rig: fish for them, or abandon the hole.";
  if (w && w.status === "drilling") return w.auto ? `The driller is making hole. Each day costs $${ops.dayRate % 1 ? ops.dayRate.toFixed(2) : ops.dayRate}; watch the money.` : "Go to the rig and make hole, or let the driller work.";
  if (find("awaitingRig")) return "The company is in line for a contractor's rig. Ventures ahead of it are hired first; it costs nothing to wait.";
  const contracted = find("contracted");
  if (contracted) return `The rig is out on contract until ${formatDate(contracted.until)}. The operator pays $${CONTRACT_PAY} when it comes back.`;

  if (w?.status === "gusher" && w.outcome?.startsWith("OIL") && !ops.production.producers.some((p) => p.wellId === w.id)) {
    const cap = find("cap");
    if (cap) return `You struck oil. Go to the rig and cap it for $${CAP_COST}${borrowing(cap.borrowCents)}; the oil sells each month.`;
  }
  if (ops.production.producers.length) return "The oil sells at each month's end. The rig is free: drill an offset on the structure, lease more of the ground around it, or look elsewhere.";

  // Someone is out for the company: nothing comes of it until time runs.
  const task = knowledge.task;
  if (task) return task.kind === "walk"
    ? `The party is out on the ${surveyName(task.surveyId)} survey${task.then?.length ? `, ${task.then.length} more to walk after it` : ""}. Carry on until they ride back${task.then?.length ? " or find something" : ""}.`
    : task.kind === "consult" && task.who === "geologist" ? `The geologist is reading the ${surveyName(task.surveyId)} survey. Carry on until his letter comes.`
    : "The company's errand is under way. Carry on until the answer comes back.";

  // Before the first well: how to find a place to drill.
  if (!w && ops.past.length === 0 && (find("drill") || find("leaseAndDrill"))) {
    const k = knowledge.evidence;
    const leased = find("drill");
    if (leased) return `Stake a well on the ${surveyName(leased.surveyId)} lease. Put it on the flank of the rise rather than its crown.`;
    // Find the Fun step 3: look, then read what was seen, then put money into the ground.
    if (!k.some((e) => e.kind === "walked")) return "Send the party out to look. They walk the land round a ringed hill, looking for what oil gives away: gas bubbling, sour springs, waxy dirt, a rise in the prairie.";
    const signs = k.filter((e) => e.kind === "surfaceSign" && e.sign !== "mound");
    if (!signs.length) return "Send the party further round the hills. Gas and sour springs cluster where oil lies beneath, and nothing seen is not nothing there.";
    if (!signs.some((e) => "surveyId" in e && k.some((r) => r.kind === "reading" && r.surveyId === e.surveyId))) return "Have the geologist read the ground where the party saw signs. He says how deep the rock may lie, so the driller knows what he is aiming at.";
    return "Lease a ringed survey, where the party saw signs. Then stake a well there, on the flank of the rise rather than its crown.";
  }

  const lead = !withLead ? "" : w?.status === "dry" ? "A dry hole still teaches you the ground. " : w?.status === "gusher" ? "Gas has no buyer in 1890. " : "";
  const drill = find("drill"), lease = find("leaseAndDrill"), contract = find("contract"), rig = find("buyRig"), pull = find("pull");
  if (pull && !drill) return `${lead}Pull the casing from the ${w?.name ?? "old hole"} first: ${Math.round(pull.costCents / (ops.dayRate * 100))} days of rig time, about ${usd(pull.valueCents)} back${borrowing(pull.borrowCents)}.`;
  // Find the Fun balance: between a token hole and a real attempt, contract work is open too; say so.
  const save = contract ? ` Or take a month's contract work with the rig first (the books), to build up the money for a real attempt.` : "";
  if (drill) return `${lead}Choose a better spot on the ${surveyName(drill.surveyId)} lease and drill again${borrowing(drill.borrowCents)}.${save}`;
  if (lease) return `${lead}Lease better ground (from ${usd(lease.leaseCents)}) and drill again${borrowing(lease.borrowCents)}.${save}`;
  if (contract) return `${lead}There is not enough money for another well. Take a contract with the rig (the books): $${CONTRACT_WAGES} for the crew now, $${CONTRACT_PAY} in ${CONTRACT_DAYS} days${contract.borrowCents ? `, borrowing ${usd(contract.borrowCents)} for the wages` : ""}.`;
  const hire = find("hire");
  if (hire && !contract && !rig) return `${lead}${hire.leaseCents ? `Lease ground (from ${usd(hire.leaseCents)}) and hire` : `Hire`} a contractor's rig for the ${surveyName(hire.surveyId)} survey (its field notes)${borrowing(hire.borrowCents)}.`;
  if (rig) return `${lead}Buy a used rig ($${USED_RIG_PRICE}) in the books to work again${borrowing(rig.borrowCents)}.`;
  return `${lead}Wait for the month's end.`;
}

/**
 * The first sentence of a line of advice, for the map's card. A survey's initial ("the N. Bell lease") does not
 * end one, nor does a well's number ("the T. Byrd No. 2").
 */
export function firstSentence(t: string): string {
  const i = t.search(/(?<!(?:^|\s)(?:[A-Z]|No))[.:]\s/);
  return i > 0 && i < t.length - 2 ? t.slice(0, i + 1) : t;
}

/** A survey's initials kept with its name ("G. Ostrander"), and a well's number with "No.", so a line never breaks between them. */
export const keepInitials = (t: string) => t.replace(/(?<=(?:^|\s)(?:[A-Z]|No)\.) /g, "\u00a0");
