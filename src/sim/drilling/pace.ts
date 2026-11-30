/**
 * Step 5.2: one drilling practice for every hole in the county, the company's and other operators'
 * (docs/investigations/step5.2-plan.md). What keeps a cable-tool hole from being drilled faster than
 * it was: the cuttings that must be bailed out every few feet, the crew's Sunday, and the machinery's
 * breakdowns. Each is a documented kind of delay; how often and how long are calibrated to the
 * documented population (Carll, 1880), not to force an average.
 *
 * Evidence (docs/research/contracting-1876-1903.md §4):
 * - Carll, Geology of the Oil Regions (1880), §410–418: day-by-day drilling records of nine wells
 *   (Petrolia 1876, Edenburg 1877) and Dennis No. 1 (Bradford, 1877–78). Actual drilling averaged
 *   25½–53 ft a day, best days 60–101 ft; 1,719 ft in 66 days from the start of drilling (47 of them
 *   drilling days). The tables mark time lost to fishing, to "repairing 'breakdowns' in either rig or
 *   engine", and to casing.
 * - The Edenburg diary (§418, three wells, May–July 1877): no drilling on Sundays; "breakdown; 5 h
 *   lost", "cable parted; 8 hours lost", "broke crank box", "repairing boiler; 18 h lost", "repairing
 *   boiler; 6 hours lost", "cleaning water well; 6 hours lost", "repairing rig".
 */

/**
 * Feet of cuttings and caving that one foot of hole puts in the bottom of the hole. Drilled rock,
 * crushed and mixed with the water in the hole, fills it about as fast as it is drilled, so the tools
 * must be pulled and the hole bailed every few feet (a run of the temper screw), and the cushion slows
 * the bit between bailings. Calibrated [EST]: set so that actual drilling days fall in Carll's range.
 * (Before step 5.2 it was 0.12, set with the first playable rig, which let the bit run 30–60 ft
 * between bailings and made about 80 ft a drilling day.)
 */
export const CUTTINGS_PER_FT = 1.0;

/**
 * How fast the bit cuts each rock on bottom, as a share of the rates set for the first playable rig
 * (`ROP` in systems/rig.ts: clay 9, sand 13, gravel 7, caprock 2.2, salt 5 ft an hour, never
 * calibrated). The rocks keep their order; their scale is calibrated [EST] with the cuttings so that
 * actual drilling days fall in Carll's range (his best 24 hours, 60–101 ft, bailing included).
 */
export const ROP_SCALE = 0.5;

/**
 * The crew does not drill on Sunday (the Edenburg diary, 1877: Sundays blank). A rig standing on a
 * Sunday stands; work in hand is finished, nothing new is begun. Whether Gulf Coast crews of the 1890s
 * kept Sunday is not documented [I: as Pennsylvania]. A future order may work Sundays.
 */
export const SUNDAY_REST = true;

/** Sunday, by the calendar's weekday (0 = Sunday). */
export const isRestDay = (weekday: number) => SUNDAY_REST && weekday === 0;

/** What the rig says on Sunday, and why work ordered then is refused. */
export const SUNDAY_WORDS = "Sunday: the crew rests. Work begins again at midnight.";

/**
 * Breakdowns of rig, engine and boiler while the rig works. Causes and lengths from the Edenburg
 * diary [D]; how often is calibrated to its frequency [EST: about one in two weeks of a rig's
 * working days]. A better outfit or tool dresser could lower it later (`rate` is per working day).
 */
export const BREAKDOWN = {
  /** Breakdowns per working day of a rig (about one in thirteen working days). */
  perWorkingDay: 1 / 13,
  causes: [
    { what: "The cable parted", minHours: 5, maxHours: 10 },
    { what: "The boiler needs repairing", minHours: 6, maxHours: 20 },
    { what: "The crank box broke", minHours: 4, maxHours: 12 },
    { what: "The water well needs cleaning", minHours: 4, maxHours: 8 },
    { what: "The rig needs repairing", minHours: 3, maxHours: 10 },
  ],
} as const;

/** A breakdown's cause and length (minutes), from two uniform draws. */
export function breakdownOf(u1: number, u2: number): { what: string; minutes: number } {
  const c = BREAKDOWN.causes[Math.min(BREAKDOWN.causes.length - 1, Math.floor(u1 * BREAKDOWN.causes.length))]!;
  return { what: c.what, minutes: Math.round((c.minHours + (c.maxHours - c.minHours) * u2) * 60) };
}
