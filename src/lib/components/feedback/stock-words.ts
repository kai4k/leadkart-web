/**
 * A product's and a batch's gap fields and their names (`missing-field-words.ts`): the stock list's `?missing=`
 * filter reads them.
 */
import type { FieldWords } from './missing-field-words.ts';

export const PRODUCT_WORDS = {
	hsn_code: { name: 'HSN', article: 'an' },
	gst_rate: { name: 'GST rate' },
	dosage_form: { name: 'dosage form' },
	pack_size: { name: 'pack size' },
	drug_schedule: { name: 'drug schedule' }
} as const satisfies Record<string, FieldWords>;

export const BATCH_WORDS = {
	expiry_date: { name: 'expiry', article: 'an' },
	mrp: { name: 'MRP', article: 'an' },
	purchase_price: { name: 'purchase price' },
	manufacturer_name: { name: 'maker’s name', article: 'the' },
	manufacturing_licence_number: { name: 'maker’s licence number', article: 'the' }
} as const satisfies Record<string, FieldWords>;
