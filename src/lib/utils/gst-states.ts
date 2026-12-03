/**
 * THE list of GST states and union territories (GOR-I1): Go's `GstStateCode` (the two digits that open a GSTIN, and the
 * place of supply of a sale), with the name each stands for. Go carries only the code; a person reads and picks the
 * name. Held equal to the generated enum by a unit test (a leaf of `lib/utils` imports nothing of `lib/api`), so a code
 * Go adds or retires fails until this table follows: the retired 25 and 28 are not here, 26 is Dadra and Nagar Haveli
 * and Daman and Diu, 37 is Andhra Pradesh.
 */
const GST_STATES = {
	'01': 'Jammu and Kashmir',
	'02': 'Himachal Pradesh',
	'03': 'Punjab',
	'04': 'Chandigarh',
	'05': 'Uttarakhand',
	'06': 'Haryana',
	'07': 'Delhi',
	'08': 'Rajasthan',
	'09': 'Uttar Pradesh',
	'10': 'Bihar',
	'11': 'Sikkim',
	'12': 'Arunachal Pradesh',
	'13': 'Nagaland',
	'14': 'Manipur',
	'15': 'Mizoram',
	'16': 'Tripura',
	'17': 'Meghalaya',
	'18': 'Assam',
	'19': 'West Bengal',
	'20': 'Jharkhand',
	'21': 'Odisha',
	'22': 'Chhattisgarh',
	'23': 'Madhya Pradesh',
	'24': 'Gujarat',
	'26': 'Dadra and Nagar Haveli and Daman and Diu',
	'27': 'Maharashtra',
	'29': 'Karnataka',
	'30': 'Goa',
	'31': 'Lakshadweep',
	'32': 'Kerala',
	'33': 'Tamil Nadu',
	'34': 'Puducherry',
	'35': 'Andaman and Nicobar Islands',
	'36': 'Telangana',
	'37': 'Andhra Pradesh',
	'38': 'Ladakh',
	'97': 'Other Territory'
} as const satisfies Readonly<Record<string, string>>;

export type GstStateCode = keyof typeof GST_STATES;

/** The state picker's choices: every state by its name, alphabetical (a native select jumps to a typed letter). */
export const GST_STATE_OPTIONS: ReadonlyArray<{ value: GstStateCode; label: string }> = (
	Object.entries(GST_STATES) as Array<[GstStateCode, string]>
)
	.map(([value, label]) => ({ value, label }))
	.sort((a, b) => a.label.localeCompare(b.label));

/** "Maharashtra (27)"; a code this table does not know (a retired one on an old GSTIN) as Go sent it. */
export function stateText(code: string): string {
	const name = Object.hasOwn(GST_STATES, code) ? GST_STATES[code as GstStateCode] : undefined;
	return name ? `${name} (${code})` : code;
}
