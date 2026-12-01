import { useEffect, useRef, useState } from "preact/hooks";
import { ReckoningLine, StopAt } from "./Reckoning";
import { formatClock, formatDate, type GameRuntime, type Snapshot, type Speed } from "../app/runtime";
import { CAP_COST, COSTS, DRIVE, DRIVE_ALLOWANCE_FT, drivePipeCents, haulQuote, MAX_STRINGS, MIN_STRING_FT, PIPE, stringCostCents, SWEET_FT, MINUTES_PER_DAY, wholeFeet, type DriveJob, type SampleEvidence } from "../sim";
import { drawScene, SceneState } from "../render/rig/scene";
import { CasingSheet } from "./Casing";
import { AdviceCard } from "./Crew";
import { RigAudio } from "./rigAudio";
import { toCalendar } from "../sim";
import { isRestDay } from "../sim/drilling/pace";
import { rigWell } from "./rigWell";
import { accountFor, HoleAccount } from "./Ground";
import { OrdersChoice } from "./Orders";

interface Props {
  runtime: GameRuntime;
  snap: Snapshot;
  onClose: () => void;
}

const STROKES_PER_SECOND = 0.85;
const OPS: Record<string, string> = { rigup: "Raising the derrick", bail: "Bailing the hole", dress: "Dressing the bit at the forge", case: "Running casing", fish: "Fishing for the tools", drive: "Letting the drive pipe down", swage: "Swaging the crushed pipe", repair: "Repairing" };

/** Feet the shoe made in about the last two hours, and the best two hours it has made. */
function going(d: DriveJob): { lately: number; peak: number } {
  const back = d.log[Math.max(0, d.log.length - 3)];
  return { lately: back ? Math.max(0, d.shoeFt - back.ft) : 0, peak: d.peak ?? 0 };
}

/** The driller's words for how the pipe is going: never a number he could not read off the log. */
function goingWord(d: DriveJob): string {
  if (d.refused && !d.pounding) return "He calls it refusal.";
  const { lately, peak } = going(d);
  if (d.log.length < 3) return "Just started.";
  if (peak <= 0 || lately >= 0.6 * peak) return "Going down steadily.";
  if (lately >= 0.3 * peak) return "Going down harder.";
  return d.pounding ? "Pounding past refusal." : "Going down hard.";
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const feet = (ft: number) => (ft < 1 ? `${Math.max(1, Math.round(ft * 12))} in` : `${ft.toFixed(1)} ft`);

export function RigView({ runtime, snap, onClose }: Props) {
  const well = rigWell(snap.ops);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const trace = useRef<HTMLCanvasElement>(null);
  const audio = useRef(new RigAudio());
  const [muted, setMuted] = useState(false);
  const [casingOpen, setCasingOpen] = useState(false);
  const latest = useRef(snap);
  latest.current = snap;

  // Time runs at rig pace while this view is open.
  useEffect(() => {
    runtime.setAtRig(true);
    return () => { runtime.setAtRig(false); audio.current.stop(); };
  }, [runtime]);

  // The animated plate and the line-tension trace.
  useEffect(() => {
    const el = stage.current!, cv = canvas.current!;
    const scene = new SceneState();
    const tension: number[] = [];
    let raf = 0, last = performance.now(), anim = 0, stroke = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      anim += dt;
      const s = latest.current, w = rigWell(s.ops);
      if (!w) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = el.clientWidth, ch = el.clientHeight;
      if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
        cv.width = Math.round(cw * dpr);
        cv.height = Math.round(ch * dpr);
        cv.style.width = `${cw}px`;
        cv.style.height = `${ch}px`;
      }
      const working = w.status === "drilling" && !w.busy && s.speed !== "paused";
      const prev = stroke;
      if (working) stroke = (stroke + dt * STROKES_PER_SECOND) % 1;
      // A blow lands at the bottom of each stroke.
      if (working && prev < 0.5 && stroke >= 0.5) {
        const slack = w.reachFt - w.depthFt;
        audio.current.blow(w.contact, slack > SWEET_FT);
        audio.current.chuff();
      }
      audio.current.roar(w.status === "gusher");
      const ctx = cv.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const samples = s.knowledge.evidence.filter((e): e is SampleEvidence => e.kind === "sample");
      drawScene(ctx, scene, { w: cw, h: ch, anim, gameTime: s.time, well: w, samples, stroke }, dt);

      // Line tension: a crisp sawtooth when the tools strike squarely, mush when slack, flat when short.
      const slack = w.reachFt - w.depthFt;
      const phase = Math.sin(stroke * Math.PI * 2);
      tension.push(working ? (phase > 0 ? phase : phase * 0.3) * (0.25 + 0.75 * w.contact) * (slack > SWEET_FT ? 0.45 : 1) : 0);
      if (tension.length > 160) tension.shift();
      const tr = trace.current;
      if (!tr) return;
      const tw = tr.clientWidth, th = tr.clientHeight;
      if (tr.width !== Math.round(tw * dpr)) { tr.width = Math.round(tw * dpr); tr.height = Math.round(th * dpr); }
      const t = tr.getContext("2d")!;
      t.setTransform(dpr, 0, 0, dpr, 0, 0);
      t.clearRect(0, 0, tw, th);
      t.strokeStyle = "rgba(42,33,24,0.25)";
      t.beginPath(); t.moveTo(0, th * 0.7); t.lineTo(tw, th * 0.7); t.stroke();
      t.strokeStyle = w.contact > 0.85 ? "#2a2118" : "#a3302a";
      t.lineWidth = 1.5;
      t.beginPath();
      tension.forEach((v, i) => { const x = (i / 160) * tw, y = th * 0.7 - v * th * 0.6; if (i) t.lineTo(x, y); else t.moveTo(x, y); });
      t.stroke();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const act = (type: string, payload: Record<string, unknown> = {}) => () => { audio.current.start(); runtime.command(type, payload as never); };
  const feed = (on: boolean) => {
    audio.current.start();
    const w = rigWell(latest.current.ops);
    if (on && latest.current.speed === "paused" && w?.status === "drilling") runtime.setSpeed("1x");
    if (w) runtime.command("rig.feed", { on });
  };

  // Hold Space to feed; B, D, C, A for the operations; Escape for the map.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") { onClose(); return; }
      // The map's speed keys work here too (Space is the feed at the rig).
      const sp = ({ "1": "1x", "2": "4x", "3": "16x", "4": "skip" } as const)[e.key as "1"];
      if (sp) { runtime.setSpeed(sp); return; }
      // Step 4: a hired rig's crew works the tools; only the pipe is the company's to order.
      if (rigWell(latest.current.ops)?.hired) { if (e.key === "c") act("rig.case")(); return; }
      if (e.key === " " && !e.repeat) { e.preventDefault(); feed(true); }
      if (e.key === " ") e.preventDefault();
      if (e.key === "b") act("rig.bail")();
      if (e.key === "d") act("rig.dress")();
      if (e.key === "c") act("rig.case")();
      const w = rigWell(latest.current.ops);
      if (!w) return;
      if (e.key === "a") act("rig.auto", { on: !w.auto })();
      if (e.key === "Escape") onClose();
    };
    const up = (e: KeyboardEvent) => { if (e.key === " ") { e.preventDefault(); feed(false); } };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => { window.removeEventListener("keydown", down, true); window.removeEventListener("keyup", up, true); };
  });

  if (!well) return null;
  const capped = snap.ops.production.producers.some((p) => p.wellId === well.id);
  const slack = well.reachFt - well.depthFt;
  const needle = Math.max(-1, Math.min(1, slack < 0 ? slack / 1.5 - 0.3 : slack <= SWEET_FT ? -0.3 + (slack / SWEET_FT) * 0.6 : 0.3 + (slack - SWEET_FT) / 6));
  const lineWord = slack < 0 ? "Tools short of bottom" : slack <= SWEET_FT ? "Striking square" : "Slack in the line";
  const days = Math.floor((snap.time - well.spudAt) / MINUTES_PER_DAY);
  const done = well.status === "gusher" || well.status === "dry";
  const account = done ? accountFor(snap, well.id) : undefined;
  const nextPipe = well.strings.length < MAX_STRINGS ? PIPE[well.strings.length]! : null;
  const caseCost = nextPipe ? Math.ceil(stringCostCents(well.strings.length, Math.round(well.depthFt)) / 100) : 0;
  const canCase = !!nextPipe && well.depthFt - well.casedFt >= MIN_STRING_FT;
  // Step 5.2: a repair says what broke; on Sunday the crew rests.
  const busy = well.busy ? (well.busy.op === "repair" && well.busy.what ? `${well.busy.what}; repairing` : OPS[well.busy.op] ?? null) : null;
  // Step 5.2: on Sunday the crew rests; work in hand finishes, and no work is begun (the sim refuses it too).
  const restDay = isRestDay(toCalendar(snap.time).weekday);
  const sunday = restDay && !well.busy && (well.status === "drilling" || well.status === "stuck");
  const speeds: [Speed, string][] = [["paused", "Pause"], ["1x", "1×"], ["4x", "4×"], ["16x", "16×"], ["skip", "Carry on"]];
  // Every panel carries the clock: a stuck hole on a Sunday, or a contractor's driller deciding, needs time to pass.
  const speedRow = (
    <div class="rig-speeds" role="radiogroup" aria-label="Rig speed">
      {speeds.map(([sp, label]) => (
        <button key={sp} type="button" role="radio" aria-checked={snap.speed === sp} onClick={() => runtime.setSpeed(sp)}>{label}</button>
      ))}
    </div>
  );
  // Step 5.2 P1: the crew holds at the depth the company set.
  const held = well.stopAtFt != null && well.depthFt >= well.stopAtFt && well.status === "drilling" && !well.busy;
  // Nobody on the line for an hour or more: say so, plainly and in red.
  const idle = well.status === "drilling" && !well.auto && !well.busy && well.idleTicks >= 12;
  const capPath = snap.paths.find((p) => p.kind === "cap");
  const advice = snap.ops.crew.pending && snap.ops.crew.pending.wellId === well.id ? snap.ops.crew.pending : null;
  const pullPath = snap.paths.find((p) => p.kind === "pull" && p.wellId === well.id);
  const drive = well.drive ?? null;
  const collapse = well.collapse ?? null;
  const head = snap.ops.tools.driveHead;
  const driveCost = nextPipe ? Math.ceil((drivePipeCents(well.strings.length, Math.round(well.depthFt) + DRIVE_ALLOWANCE_FT) + (head ? 0 : DRIVE.headCents)) / 100) : 0;
  // The bailer has shown sand coming back into the hole: the rig offers drive pipe alongside let-down casing.
  const sandBack = (well.lastInflow ?? 0) >= 1.5 && well.depthFt > well.casedFt + 5;
  const startDrive = () => { audio.current.start(); if (!head && runtime.command("company.buyDriveHead", null)) return; runtime.command("rig.drive", null); };
  const lastString = well.strings[well.strings.length - 1];
  const capBorrow = capPath && capPath.kind === "cap" ? capPath.borrowCents : 0;
  // Step 4: a contractor's rig on the company's well: its driller, its terms.
  const hired = well.hired ?? null;
  const hiredFrom = hired ? snap.ops.rush.contractors?.find((c) => c.id === hired.contractor) : undefined;
  const man = hiredFrom?.driller ?? snap.ops.crew.driller;
  const byFoot = hired?.form === "footage";
  const daysOn = Math.max(1, Math.ceil((snap.time - well.spudAt) / 1440));
  // Step 5: the company's rig and crew on a venture's hole: its terms, and who decides what.
  const job = well.client ? snap.ops.contracting.client : null;
  const jobDays = job ? Math.min(daysOn, job.limitDays ?? daysOn) : 0;
  const jobTerms = !job ? "" : job.form === "footage" ? `by the foot, as deep as ${(job.limitFt ?? 0).toLocaleString("en-US")} ft` : `by the day, ${jobDays} of as many as ${job.limitDays} days`;
  const jobStuckByDay = !!job && job.form === "day" && well.status === "stuck";
  const terms = !hired ? "" : byFoot ? `by the foot, paid to ${(hired.limitFt ?? 0).toLocaleString("en-US")} ft` : `by the day, ${Math.min(daysOn, hired.limitDays ?? daysOn)} of ${hired.limitDays} days`;
  // Find the Fun step 2: with the driller on the company's own hole, the rig is supervised, not operated: the
  // reckoning, how he runs it, what he has spent, where to stop; the hand-drilling instruments wait for "Take the controls".
  const supervised = !job && !hired && well.auto && (well.status === "drilling" || well.status === "rigging") && !(drive && !busy);
  const spent = snap.ops.ledger.entries.filter((e) => e.category === "drilling" && e.ref?.wellId === well.id).slice(-3).reverse();

  return (
    <div class="rig" role="dialog" aria-label={`The rig: ${well.name}`}>
      <div class="rig-stage" ref={stage}>
        <canvas ref={canvas} role="img" data-testid="rig-scene" aria-label={`${well.name}, ${wholeFeet(well.depthFt)} feet. ${busy ?? (sunday ? "The crew rests" : well.status === "drilling" ? lineWord : well.status)}.`} />
      </div>

      <header class="rig-top">
        <button type="button" class="rig-back" onClick={onClose}>← Map</button>
        <div class="rig-title">
          <h2>{well.name}</h2>
          <p data-testid="rig-status" class={idle ? "red" : ""}>{done ? well.outcome : held ? `Holding at ${wholeFeet(well.depthFt)} ft, as you said: drill on, or plug the hole.` : sunday ? "Sunday: the crew rests. Work begins again at midnight." : advice ? `${man.name} has a recommendation.` : collapse && !busy ? `The ${PIPE[well.strings[well.strings.length - 1]?.size ?? 0]!.name} has collapsed at about ${collapse.atFt} ft.` : drive && !busy ? (drive.refused && !drive.pounding ? "The pipe has about stopped. Set it here, or drive on." : `The maul is on the ${PIPE[drive.size]!.name} drive pipe.`) : busy ? `${busy}…${well.status === "rigging" && well.auto ? " The driller will start when it is up." : ""}` : well.status === "stuck" ? (byFoot ? `The tools are stuck. ${man.name} decides what is done: by the foot, it is the contractor's hole to save or lose.` : "The tools are stuck.") : hired ? `${man.name} is running ${hiredFrom?.name ?? "the contractor"}'s tools, ${terms}.` : job && well.auto ? `${man.name} is making hole for ${job.operator}, ${jobTerms}.` : well.auto ? "The driller is running the tools." : idle ? `Nobody is working the line. Rig time runs on at $${snap.ops.dayRate % 1 ? snap.ops.dayRate.toFixed(2) : snap.ops.dayRate} a day.` : "Hold Feed to let out line and keep the needle in the band, or let the driller work."}</p>
        </div>
        <button type="button" class="rig-back" aria-pressed={muted} onClick={() => { setMuted(!muted); audio.current.setMuted(!muted); }}>{muted ? "Sound off" : "Sound on"}</button>
      </header>

      <aside class={`rig-gauges${supervised ? " rig-gauges-three" : ""}`} aria-label="Rig gauges">
        <div class="gauge gauge-depth"><span>Depth</span><b data-testid="rig-depth">{wholeFeet(well.depthFt)}</b><i>feet</i></div>
        {/* Find the Fun step 2: the cuttings and the bit are the hand driller's instruments; the supervisor needs depth, pipe and money. */}
        {!supervised && <div class="gauge"><span>Cuttings</span><div class={`bar ${well.fillFt > 5.5 ? "warn" : ""}`}><div style={{ width: `${Math.min(100, (well.fillFt / 10) * 100)}%` }} /></div><i>{well.fillFt > 5.5 ? "bail the hole" : `${well.fillFt.toFixed(1)} ft in the hole`}</i></div>}
        {!supervised && <div class="gauge"><span>Bit</span><div class={`bar ${well.sharp < 0.4 ? "warn" : ""}`}><div style={{ width: `${well.sharp * 100}%` }} /></div><i>{well.sharp < 0.4 ? "blunt: dress it" : "sharp enough"}</i></div>}
        <button type="button" class="gauge gauge-btn" data-testid="casing-open" aria-label={`Casing: ${well.strings.length} of ${MAX_STRINGS} strings set, ${Math.round(well.openSandFt)} ft of open sand`} onClick={() => setCasingOpen(true)}>
          <span>Casing {well.strings.length}/{MAX_STRINGS}</span>
          <div class={`bar ${well.openSandFt > 80 ? "warn" : ""}`}><div style={{ width: `${Math.min(100, well.openSandFt / 1.5)}%` }} /></div>
          <i>{well.openSandFt > 80 ? "sand caving in" : lastString ? `${PIPE[lastString.size]!.name} at ${lastString.seatFt} ft` : "none set"}</i>
        </button>
        <div class="gauge gauge-money"><span>Funds</span><b data-testid="rig-cash">${Math.floor(snap.ops.cash)}</b><i>day {days} · {formatDate(snap.time)} {formatClock(snap.time)}</i></div>
      </aside>

      {!done && advice && (
        <footer class="rig-controls rig-advice">
          <AdviceCard runtime={runtime} snap={snap} />
        </footer>
      )}

      {!done && !advice && (
        <footer class={`rig-controls${job && !(well.status === "stuck" && !well.busy) && !(drive && !busy) ? " rig-controls-client" : ""}${supervised ? " rig-controls-supervised" : !job && !hired && snap.reckoning && !(well.status === "stuck" && !well.busy) && !(drive && !busy) ? " rig-controls-reckon" : ""}`}>
          {jobStuckByDay && !well.busy ? (<>
            <div class="rig-row" data-testid="client-stuck">
              <p class="meta rig-lost">By the day, {cap1(job!.operator)} decides: it pays for fishing while its money lasts, and gives the hole up when it cannot.</p>
              <button type="button" class="button" data-testid="client-withdraw" onClick={act("contract.withdraw")}>Take the rig off<small>paid to today</small></button>
            </div>
            {speedRow}</>
          ) : well.status === "stuck" && !well.busy && byFoot ? (<>
            <div class="rig-row" data-testid="hired-stuck">
              <p class="meta rig-lost">{man.name} will fish while he judges the hole worth it, at the contractor's cost, or give it up as lost. The company pays nothing for a lost hole.</p>
            </div>
            {speedRow}</>
          ) : well.status === "stuck" && !well.busy && collapse ? (<>
            <div class="rig-row rig-row-two" data-testid="collapse">
              {collapse.attempts < DRIVE.swageAttempts ? (
                <button type="button" class="button button-primary" data-testid="swage" disabled={restDay} onClick={act("rig.fish")}>Swaging job<small>{DRIVE.swageDays} days · ${DRIVE.swageCents / 100} · no promise</small></button>
              ) : (
                <p class="meta rig-lost">Nothing left in the hole to take hold of.</p>
              )}
              <button type="button" class="button" onClick={act("rig.abandon")}>Abandon the hole</button>
            </div>
            {speedRow}</>
          ) : well.status === "stuck" && !well.busy ? (<>
            <div class="rig-row" data-testid="stuck">
              {restDay && <p class="meta rig-lost" data-testid="stuck-sunday">Sunday: the crew can't fish until midnight. Carry on to let the day pass.</p>}
              <button type="button" class="button button-primary" disabled={restDay} onClick={act("rig.fish")}>Fishing job<small>8 hours · ${COSTS.fishing}</small></button>
              <button type="button" class="button" onClick={act("rig.abandon")}>Abandon the hole</button>
            </div>
            {speedRow}</>
          ) : drive && !busy ? (
            <>
              <div class="drive-panel" data-testid="drive-panel" aria-live="polite">
                <p class="drive-head"><b>Driving the {PIPE[drive.size]!.name}</b><span>shoe at {wholeFeet(drive.shoeFt)} ft · {wholeFeet(drive.drivenFt)} ft driven</span></p>
                <div class="drive-log" aria-hidden="true">
                  {drive.log.slice(1).map((e, i) => { const made = Math.max(0, e.ft - drive.log[i]!.ft); const top = Math.max(1, ...drive.log.slice(1).map((x, j) => Math.max(0, x.ft - drive.log[j]!.ft))); return <i key={e.t} style={{ height: `${Math.max(6, (made / top) * 100)}%` }} />; })}
                </div>
                <p class={`drive-word${drive.refused && !drive.pounding ? " red" : ""}`}>{goingWord(drive)} <span class="meta">Last two hours: {feet(going(drive).lately)}.</span></p>
              </div>
              <div class="rig-row">
                {job ? <p class="meta">The pipe is {cap1(job.operator)}'s: where it is set is its call.</p> : <>
                <button type="button" class="button button-primary" data-testid="set-drive" onClick={act("rig.setDrive")}>Set it here<small>{wholeFeet(drive.shoeFt)} ft</small></button>
                <button type="button" class="button" data-testid="drive-on" disabled={!drive.refused || drive.pounding || restDay} onClick={act("rig.driveOn")}>Drive on<small>{drive.pounding ? "pounding" : "past refusal"}</small></button>
                <button type="button" class="button" onClick={act("rig.abandon")}>Abandon<small>the hole</small></button></>}
                {!hired && <button type="button" class="button" data-testid="driller" aria-pressed={well.auto} onClick={act("rig.auto", { on: !well.auto })}>{well.auto ? "Take the controls" : "Let the driller"}<small>A</small></button>}
              </div>
              {speedRow}
            </>
          ) : hired ? (
            <>
              <div class="hired-panel" data-testid="hired-panel">
                <p><b>{hiredFrom?.name ?? "A contractor"}'s rig</b>, {man.name} on the tools · {terms}</p>
                <p class="meta">The contractor's crew works the line. The company directs the hole: pipe, how deep, or to stop.{byFoot ? " By the foot, stuck tools and lost holes are the contractor's." : " By the day, every day is the company's."}</p>
              </div>
              <div class="rig-row">
                <button type="button" class="button" disabled={!!busy || restDay || well.status !== "drilling" || !canCase} onClick={act("rig.case")}>{nextPipe ? <span>Set <span class="nowrap">{nextPipe.name}</span></span> : "No pipe left"}<small>{!nextPipe ? "open hole" : canCase ? `$${caseCost}` : "no hole yet"}</small></button>
                <button type="button" class="button" data-testid="hire-extend" disabled={snap.ops.cash < 300} onClick={act("hire.extend", { depositCents: 30_000 })}>Set $300 more aside<small>{byFoot ? `${Math.floor(30_000 / 60)} ft more` : `${Math.floor(30_000 / 2_100)} days more`}</small></button>
                <button type="button" class="button" onClick={act("rig.abandon")}>Stop here<small>plug the hole</small></button>
                {sandBack && nextPipe && well.status === "drilling" && (
                  <button type="button" class="button rig-row-span" data-testid="drive-start" disabled={!!busy || restDay} onClick={startDrive}>Drive the {nextPipe.name} instead<small>about ${driveCost}{head ? "" : `, with a drive head ($${DRIVE.headCents / 100})`}</small></button>
                )}
              </div>
              {speedRow}
            </>
          ) : supervised ? (
            <>
              <ReckoningLine snap={snap} />
              <OrdersChoice runtime={runtime} snap={snap} compact />
              {spent.length > 0 && (
                <ul class="spent" data-testid="spent" aria-label="Spent on this hole">
                  {spent.map((e, i) => {
                    const cents = -e.lines.filter((l) => l.account === "cash").reduce((a, l) => a + l.cents, 0);
                    return <li key={i}><span class="meta">{formatDate(e.t)}</span> {e.memo.replace(` in the ${well.name}`, "").replace(` on the ${well.name}`, "").replace(` for the ${well.name}`, "")}<b>{cents > 0 ? ` $${Math.ceil(cents / 100)}` : ""}</b></li>;
                  })}
                </ul>
              )}
              <StopAt runtime={runtime} snap={snap} />
              <div class="rig-row rig-row-two">
                <button type="button" class="button" data-testid="driller" aria-pressed={well.auto} onClick={act("rig.auto", { on: false })}>Take the controls<small>drill by hand · A</small></button>
                <button type="button" class="button" disabled={well.status !== "drilling"} onClick={act("rig.abandon")}>Plug the hole<small>stop here</small></button>
              </div>
              {speedRow}
            </>
          ) : (
            <>
              {job && (
                <div class="hired-panel client-panel" data-testid="client-panel">
                  <p><b>{cap1(job.operator)}'s well</b>, for {job.principal.name} · {jobTerms}</p>
                  <p class="meta">The company's crew and {man.name} work the line. {cap1(job.operator)} orders and pays for the pipe{job.form === "day" ? ", and its fishing" : ""}.{job.form === "footage" ? " By the foot, a lost hole earns the company nothing." : ""}</p>
                </div>
              )}
              {!job && !hired && <ReckoningLine snap={snap} />}
              {!job && !hired && <StopAt runtime={runtime} snap={snap} />}
              <div class="feel" aria-live="polite">
                <div class="dial" aria-hidden="true"><div class="band" /><div class="needle" style={{ transform: `rotate(${needle * 70}deg)` }} /></div>
                <div class="feel-text"><b class={!sunday && (slack < 0 || slack > SWEET_FT) ? "red" : ""}>{sunday ? "The crew rests" : held ? "Holding" : well.status === "drilling" && !busy ? lineWord : busy ?? "Waiting"}</b><canvas ref={trace} class="trace" aria-hidden="true" /></div>
              </div>
              <button
                type="button"
                class="feed"
                data-testid="feed"
                aria-pressed={well.feeding}
                disabled={!!busy || sunday || well.auto || well.status !== "drilling"}
                onPointerDown={(e) => {
                  // Keep the press even if the finger slides off; capture is best-effort.
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* not capturable */ }
                  feed(true);
                }}
                onPointerUp={() => feed(false)}
                onPointerCancel={() => feed(false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                Feed the line<small>hold · Space</small>
              </button>
              <div class="rig-row">
                <button type="button" class="button" disabled={!!busy || restDay || well.status !== "drilling"} onClick={act("rig.bail")}>Bail<small>B · sample</small></button>
                <button type="button" class="button" disabled={!!busy || restDay || well.status !== "drilling"} onClick={act("rig.dress")}>Dress bit<small>D</small></button>
                {job ? (
                  <button type="button" class="button" data-testid="client-withdraw" onClick={act("contract.withdraw")}>Take the rig off<small>{job.form === "footage" ? "earns nothing" : "paid to today"}</small></button>
                ) : (
                  <button type="button" class="button" disabled={!!busy || restDay || well.status !== "drilling" || !canCase} onClick={act("rig.case")}>{nextPipe ? <span>Set <span class="nowrap">{nextPipe.name}</span></span> : "No pipe left"}<small>{!nextPipe ? "open hole" : canCase ? `$${caseCost}` : "no hole yet"}</small></button>
                )}
                <button type="button" class={`button ${idle ? "button-primary" : ""}`} data-testid="driller" aria-pressed={well.auto} disabled={well.status !== "drilling" && well.status !== "rigging"} onClick={act("rig.auto", { on: !well.auto })}>{well.auto ? (well.status === "rigging" ? "Driller ready" : "Take the controls") : "Let the driller"}<small>{well.status === "rigging" && well.auto ? "when it's up" : "A"}</small></button>
                {!job && sandBack && nextPipe && well.status === "drilling" && (
                  <button type="button" class="button rig-row-span" data-testid="drive-start" disabled={!!busy || restDay} onClick={startDrive}>Drive the {nextPipe.name} instead<small>about ${driveCost}{head ? "" : `, with a drive head ($${DRIVE.headCents / 100})`}</small></button>
                )}
              </div>
              {speedRow}
            </>
          )}
        </footer>
      )}

      {done && (
        <div class={`result ${well.status}`} role="status" data-testid="rig-result">
          <p class="result-word">{well.status === "gusher" ? (well.outcome?.startsWith("GAS") ? "Gas." : "Oil.") : "Dry hole."}</p>
          <p>{well.outcome}</p>
          <p class="result-meta">{wholeFeet(well.depthFt)} ft in {days} days · ${Math.floor(snap.ops.cash)} left</p>
          {job?.settled && (
            <p class="result-meta" data-testid="client-settled">{cap1(job.operator)}'s well. {job.settled.owedCents === 0 ? "By the foot, a hole not finished earns the company nothing." : `${cap1(job.operator)} owed the company $${(job.settled.owedCents / 100).toFixed(2)}${job.settled.shortCents > 0 ? ` and could pay only $${(job.settled.paidCents / 100).toFixed(2)}` : ", paid in full"}.`} {well.status === "gusher" && well.outcome?.startsWith("OIL") ? "The oil is theirs." : ""}</p>
          )}
          {account && !(well.status === "gusher" && well.outcome?.startsWith("OIL")) && <HoleAccount account={account} />}
          {!job && well.status === "gusher" && well.outcome?.startsWith("OIL") && !capped && (() => {
            const c = snap.ops.haul?.contract;
            const haul = c ? `up to ${c.bblPerWellDay} bbl a day at ${c.centsPerBbl}¢, under contract` : `hauled about ${Math.round(haulQuote(well.x, well.y, snap.ops.haul).cents)}¢ a barrel by the field's teams`;
            return (
            capBorrow > 0 ? (
              <button type="button" class="button button-primary" data-testid="cap" onClick={() => { audio.current.start(); if (!runtime.command("bank.borrow", { cents: capBorrow })) runtime.command("prod.cap", {}); }}>
                Borrow ${capBorrow / 100} and cap it<small>${CAP_COST} · {haul}</small>
              </button>
            ) : (
              <button type="button" class="button button-primary" data-testid="cap" disabled={!capPath} onClick={act("prod.cap")}>
                Cap it and sell the oil<small>{capPath ? `$${CAP_COST} · ${haul}` : `$${CAP_COST}, more than the company can raise`}</small>
              </button>
            ));
          })()}
          {/* Find the Fun P0: an oil strike's card offers capping, never pulling the pipe out of it. */}
          {pullPath && pullPath.kind === "pull" && !(well.status === "gusher" && well.outcome?.startsWith("OIL")) && (
            <button type="button" class="button" data-testid="pull" onClick={act("rig.pull")}>
              Pull the casing<small>{Math.round(pullPath.costCents / (snap.ops.dayRate * 100))} days of rig time · about ${Math.round(pullPath.valueCents / 100)} back</small>
            </button>
          )}
          {well.pullingUntil ? <p class="result-meta">The crew is pulling the casing; back {formatDate(well.pullingUntil)}.</p> : null}
          {capped && <p class="result-meta" data-testid="capped">Capped. Teamsters haul the oil to Beaumont; it is sold at the month's end.</p>}
          {well.status === "gusher" && well.outcome?.startsWith("GAS") && <p class="result-meta">Gas has no buyer in 1890. Look for oil below or nearby.</p>}
          <button type="button" class={`button ${job || capped || well.status !== "gusher" || !well.outcome?.startsWith("OIL") ? "button-primary" : ""}`} onClick={onClose}>Back to the map</button>
        </div>
      )}
      <CasingSheet well={well} open={casingOpen} onClose={() => setCasingOpen(false)} driveHead={head}
        drive={!job && !done && well.status === "drilling" && !busy && !drive && !!nextPipe ? { pipe: nextPipe.name, cost: driveCost, start: () => { startDrive(); setCasingOpen(false); } } : null} />
    </div>
  );
}
