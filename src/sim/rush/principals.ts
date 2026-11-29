/**
 * Step 5: the man who speaks for a venture when it asks a rig to drill its hole. Public: who is
 * asking, and what he is in Beaumont's words. A pure function of the seed and the operator, so the
 * same operator is the same man in every offer.
 *
 * [EST] The callings are of the kind that put money into Gulf Coast oil ventures in the 1890s
 * (Beaumont lumber and rice, Houston and Galveston cotton and banking, Pennsylvania oil men). They
 * are types, not people: no real person is named.
 */
import { rngUnit } from "../core/rng";
import type { Principal } from "../operations";

const FIRST = ["J. W.", "R. E.", "T. J.", "W. P.", "G. W.", "A. L.", "C. H.", "E. B.", "H. M.", "S. D."];
const LAST = ["Ashby", "Calloway", "Dornan", "Fentress", "Garrity", "Holloway", "Ingle", "Kerrigan", "Lassiter", "Merriwether", "Nesbitt", "Pemberton", "Ruddock", "Stallings", "Thibodeaux", "Wardlaw"];
const CALLING = [
  "a Beaumont lumberman",
  "a Beaumont rice planter",
  "a Houston cotton factor",
  "a Galveston banker",
  "a Beaumont merchant",
  "an oil man from Pennsylvania",
  "a Houston railroad man",
  "a lawyer for Eastern money",
];

export function principalOf(seed: string, operator: string): Principal {
  const u = (k: string) => rngUnit(seed, "principal", operator, k);
  return {
    name: `${FIRST[Math.floor(u("first") * FIRST.length)]} ${LAST[Math.floor(u("last") * LAST.length)]}`,
    calling: CALLING[Math.floor(u("calling") * CALLING.length)]!,
  };
}
