/**
 * Fixed costs of the company's operations, kept apart so that modules on either side of the
 * operations state (the contract market among them) can share them without importing each other.
 */
export const COSTS = { rigUp: 350, fishing: 60 } as const;
