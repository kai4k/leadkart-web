/**
 * Go's lead profile enums in words: one table each, read by Leads (the lead's own profile) and by the Marketplace
 * (the same profile on a card), so the two never word the same value differently. A leaf: no feature, no state.
 */

export const BUSINESS_TYPE_LABEL = {
	PCD: 'PCD',
	ThirdParty: 'Third-party'
} as const;

export const MEDICINE_SYSTEM_LABEL = {
	Allopathic: 'Allopathic',
	Ayurvedic: 'Ayurvedic'
} as const;

export const ORDER_VALUE_LABEL = {
	Below5000: 'Below ₹5,000',
	Upto25000: 'Up to ₹25,000',
	Upto50000: 'Up to ₹50,000',
	Above50000: 'Above ₹50,000'
} as const;

export const BUY_TIMELINE_LABEL = {
	WithinWeek: 'Within a week',
	Within15Days: 'Within 15 days',
	WithinMonth: 'Within a month'
} as const;

/** A profile value in words: the table's label, the wire text for a value it does not know, nothing for "not given". */
export function profileLabel(
	table: Readonly<Record<string, string>>,
	wire: string
): string | undefined {
	if (wire === '') return undefined;
	return Object.hasOwn(table, wire) ? table[wire] : wire;
}
