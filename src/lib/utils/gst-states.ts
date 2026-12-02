/**
 * The GST state and territory codes (the first two characters of a GSTIN, and the place of supply of an invoice), with
 * the name each stands for. Go carries only the code; a person reads the name.
 */
const GST_STATES: Readonly<Record<string, string>> = {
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
	'97': 'Other Territory',
	'99': 'Centre Jurisdiction'
};

/** "Maharashtra (27)", the bare code for one this table does not know, and `null` when Go has no state for the supply. */
export function stateText(code: string | null | undefined): string | null {
	if (!code) return null;
	const name = Object.hasOwn(GST_STATES, code) ? GST_STATES[code] : undefined;
	return name ? `${name} (${code})` : code;
}
