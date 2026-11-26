/**
 * Money a person types is in rupees; Go stores integer paise. The two conversions live here so a form never rounds
 * on its own (`0.29 * 100` is `28.999999999999996`).
 */

/** Rupees typed by a person to whole paise (two decimals at most are typed, so rounding only absorbs float noise). */
export const rupeesToPaise = (rupees: number): number => Math.round(rupees * 100);

export const paiseToRupees = (paise: number): number => paise / 100;
