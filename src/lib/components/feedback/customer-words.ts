/** A customer's gap fields and their names (`missing-field-words.ts`): the leads list's `?missing=` filter reads them. */
import type { FieldWords } from './missing-field-words.ts';

export const CUSTOMER_WORDS = {
	phone: { name: 'mobile' },
	pincode: { name: 'PIN code' },
	address: { name: 'address', article: 'an' },
	state_code: { name: 'state' },
	// lane OW: an imported customer whose Owner mobile or email matched no member yet
	owner: { name: 'owner', article: 'an' }
} as const satisfies Record<string, FieldWords>;
