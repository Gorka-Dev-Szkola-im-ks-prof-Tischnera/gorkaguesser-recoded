/** A number the way the whole game writes it: 1,2 and 1 000. */
export const plNumber = (n: number, digits = 1) => n.toLocaleString('pl-PL', { maximumFractionDigits: digits, useGrouping: 'always' })

/** A boost of 0.25 as "+25%". */
export const bonus = (share: number) => `+${Math.round(share * 100)}%`
