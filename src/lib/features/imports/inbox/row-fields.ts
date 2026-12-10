/**
 * What a held row is edited by, per kind: a keyed table over Go's bulk rows (`BulkImport*Row`), one entry per member,
 * named by its column in the workbook (docs/import/workbook-v1.md in leadkart-go), so the person fixing a row reads the
 * name they filled in. An existing source key is never edited: a row's key is how the import knows it, and Go refuses to
 * change it (`not_editable`). A row held without one takes one (`rowFields`), which Go checks as it checks a workbook's
 * key. The kind is the inbox's own.
 *
 * Every value is the text of a cell as Go parses it, and Go's parsers are strict: a date is `YYYY-MM-DD`, a month
 * `YYYY-MM`, a choice one of the workbook's words, Yes or No. So each input kind has its editor (`ROW_EDITORS`): a date
 * is picked or typed in the date field (written back as `toDateOnly` writes it), a choice or Yes / No is chosen from the
 * workbook's own words, a month is typed as printed (`09/2027`) and written back as Go reads it. Free text, rupees
 * (`1250.50`) and whole numbers stay text: Go's format for them is the plain one a person types. The input kind also
 * says which keyboard and which hint a text field gets (`ROW_INPUTS`): keyed tables, never a branch in a component.
 */
import { z } from 'zod';
import type {
	BulkImportBatchRow,
	BulkImportProductRow
} from '#lib/api/generated/contract/inventory.ts';
import type {
	BulkImportCustomerRow,
	BulkImportOpeningBillRow
} from '#lib/api/generated/contract/orders.ts';
import type { BulkImportSupplierRow } from '#lib/api/generated/contract/purchase.ts';
import { parseExpiryMonth } from '#lib/utils/expiry-month.ts';
import type { TextFormat } from '#lib/utils/indian-formats.ts';
import type { InboxKind, InboxRowDto } from './schemas';

/** How a cell is typed in the workbook. */
export type RowInput = 'text' | 'choice' | 'whole' | 'yesno' | 'money' | 'month' | 'date';

export interface RowField<Member extends string = string> {
	member: Member;
	/** the workbook column */
	label: string;
	input: RowInput;
	/** the values a choice takes, as the workbook spells them (Go compares them by their letters only) */
	choices?: readonly string[];
	/** a keyboard and tidy-up of its own (GSTIN, PAN, phone, PIN, email) */
	format?: TextFormat;
}

/** What each input kind gives its field: the phone keyboard and the hint under it. */
export const ROW_INPUTS: Readonly<
	Record<RowInput, { inputmode: 'text' | 'numeric' | 'decimal'; hint?: string }>
> = {
	text: { inputmode: 'text' },
	choice: { inputmode: 'text' },
	whole: { inputmode: 'numeric', hint: 'A whole number, as 4' },
	yesno: { inputmode: 'text' },
	money: { inputmode: 'decimal', hint: 'Rupees, as 1250.50' },
	month: { inputmode: 'numeric', hint: 'As 2027-09, or as printed: 09/2027' },
	date: { inputmode: 'numeric' }
};

/** The editor of each input kind. */
export type RowEditor = 'text' | 'date' | 'select';
export const ROW_EDITORS: Readonly<Record<RowInput, RowEditor>> = {
	text: 'text',
	whole: 'text',
	money: 'text',
	month: 'text',
	date: 'date',
	choice: 'select',
	yesno: 'select'
};

const YES_NO = ['Yes', 'No'] as const;

/** The words a chosen cell takes: a choice's own, Yes or No; none for a typed cell. */
export const fieldChoices = (field: RowField): readonly string[] =>
	field.input === 'yesno' ? YES_NO : (field.choices ?? []);

/** The members of a bulk row a person may edit: all but its source key. */
type Editable<S extends z.ZodType> = Exclude<keyof z.input<S> & string, 'source_key'>;

const SUPPLIERS: readonly RowField<Editable<typeof BulkImportSupplierRow>>[] = [
	{ member: 'name', label: 'Name', input: 'text' },
	{
		member: 'kind',
		label: 'Kind',
		input: 'choice',
		choices: ['Manufacturer', 'Supplier', 'Packing', 'Other']
	},
	{ member: 'address_1', label: 'Address 1', input: 'text' },
	{ member: 'address_2', label: 'Address 2', input: 'text' },
	{ member: 'address_3', label: 'Address 3', input: 'text' },
	{ member: 'city', label: 'City', input: 'text' },
	{ member: 'pincode', label: 'PIN', input: 'text', format: 'pincode' },
	{ member: 'state', label: 'State', input: 'text' },
	{ member: 'gstin', label: 'GSTIN', input: 'text', format: 'gstin' },
	{ member: 'pan', label: 'PAN', input: 'text', format: 'pan' },
	{ member: 'drug_licence', label: 'Drug licence', input: 'text' },
	{ member: 'mfg_licence', label: 'Manufacturing licence', input: 'text' },
	{ member: 'phone', label: 'Mobile', input: 'text', format: 'phone' },
	{ member: 'email', label: 'Email', input: 'text', format: 'email' },
	{ member: 'payment_terms_days', label: 'Payment terms (days)', input: 'whole' },
	{ member: 'status', label: 'Status', input: 'choice', choices: ['Active', 'Inactive'] }
];

const PRODUCTS: readonly RowField<Editable<typeof BulkImportProductRow>>[] = [
	{ member: 'name', label: 'Name', input: 'text' },
	{ member: 'sku', label: 'SKU', input: 'text' },
	{ member: 'pack_size', label: 'Packing', input: 'text' },
	{ member: 'dosage_form', label: 'Dosage form', input: 'text' },
	{ member: 'hsn_code', label: 'HSN', input: 'text' },
	{ member: 'gst_percent', label: 'GST %', input: 'text' },
	{ member: 'own_brand', label: 'Own brand', input: 'yesno' },
	{ member: 'status', label: 'Status', input: 'text' },
	{ member: 'category', label: 'Category', input: 'text' },
	{ member: 'composition', label: 'Salt / composition', input: 'text' },
	{ member: 'drug_schedule', label: 'Drug schedule', input: 'text' },
	{ member: 'default_sale_rate', label: 'Sale rate (₹)', input: 'money' },
	{ member: 'manufacturer', label: 'Contract manufacturer', input: 'text' },
	{ member: 'manufacturer_key', label: 'Contract manufacturer key', input: 'text' }
];

const BATCHES: readonly RowField<Editable<typeof BulkImportBatchRow>>[] = [
	{ member: 'product_key', label: 'Product key', input: 'text' },
	{ member: 'batch_number', label: 'Batch number', input: 'text' },
	{ member: 'expiry', label: 'Expiry (YYYY-MM)', input: 'month' },
	{ member: 'manufacture_date', label: 'Mfg date', input: 'date' },
	{ member: 'mrp', label: 'MRP (₹)', input: 'money' },
	{ member: 'purchase_price', label: 'Purchase rate (₹)', input: 'money' },
	{ member: 'opening_stock', label: 'Opening stock', input: 'whole' },
	{ member: 'manufacturer_name', label: 'Manufacturer', input: 'text' },
	{ member: 'manufacturer_key', label: 'Manufacturer key', input: 'text' },
	{ member: 'manufacturing_licence_number', label: 'Manufacturing licence', input: 'text' }
];

const CUSTOMER_ACCOUNTS: readonly RowField<Editable<typeof BulkImportCustomerRow>>[] = [
	{ member: 'name', label: 'Name', input: 'text' },
	{ member: 'contact_person', label: 'Contact name', input: 'text' },
	{ member: 'address_line1', label: 'Address 1', input: 'text' },
	{ member: 'address_line2', label: 'Address 2', input: 'text' },
	{ member: 'city', label: 'City', input: 'text' },
	{ member: 'district', label: 'District', input: 'text' },
	{ member: 'pincode', label: 'PIN', input: 'text', format: 'pincode' },
	{ member: 'state', label: 'State', input: 'text' },
	{ member: 'gstin', label: 'GSTIN', input: 'text', format: 'gstin' },
	{ member: 'pan', label: 'PAN', input: 'text', format: 'pan' },
	{ member: 'drug_licence_numbers', label: 'Drug licence numbers', input: 'text' },
	{ member: 'phone', label: 'Mobile', input: 'text', format: 'phone' },
	{ member: 'email', label: 'Email', input: 'text', format: 'email' },
	{ member: 'credit_limit', label: 'Credit limit (₹)', input: 'money' },
	{ member: 'terms_days', label: 'Terms (days)', input: 'whole' },
	{ member: 'business_type', label: 'Business type', input: 'text' },
	{ member: 'medicine_system', label: 'Medicine system', input: 'text' }
];

const OPENING_BILLS: readonly RowField<Editable<typeof BulkImportOpeningBillRow>>[] = [
	{ member: 'party_kind', label: 'Party kind', input: 'choice', choices: ['Customer', 'Supplier'] },
	{ member: 'party_key', label: 'Party key', input: 'text' },
	{ member: 'entry', label: 'Entry', input: 'choice', choices: ['Bill', 'Opening difference'] },
	{ member: 'bill_number', label: 'Bill number', input: 'text' },
	{ member: 'bill_date', label: 'Bill date', input: 'date' },
	{ member: 'due_date', label: 'Due date', input: 'date' },
	{ member: 'bill_amount', label: 'Bill amount (₹)', input: 'money' },
	{ member: 'open_amount', label: 'Open amount (₹)', input: 'money' }
];

export const ROW_FIELDS: Readonly<Record<InboxKind, readonly RowField[]>> = {
	suppliers: SUPPLIERS,
	products: PRODUCTS,
	batches: BATCHES,
	customer_accounts: CUSTOMER_ACCOUNTS,
	opening_bills: OPENING_BILLS
};

/** A typed month goes empty or when it reads (Go reads `YYYY-MM`; a printed `09/2027` is written back so). */
const monthReads = (v: string) => v.trim().length === 0 || parseExpiryMonth(v) !== undefined;

/**
 * A cell's check in the edit form, where its input kind has one (a keyed table); every other cell is any text. Its
 * message is a catalogue key, the batch form's own for a printed month.
 */
const CELL_SCHEMA: Partial<Record<RowInput, z.ZodType<string, string>>> = {
	month: z.string().refine(monthReads, 'form.errors.expiryMonthInvalid')
};

/** The key column every sheet starts with (workbook v1 "Source key"). */
const KEY_FIELD: RowField = { member: 'source_key', label: 'Source key', input: 'text' };
/** Go's longest key, in characters (`bulkimport.MaxSourceKeyRunes`). */
const KEY_MAX = 200;

/** The fields a row is edited by: its kind's, after a key field when it was held without a key. */
export const rowFields = (row: Pick<InboxRowDto, 'kind' | 'source_key'>): readonly RowField[] =>
	row.source_key === '' ? [KEY_FIELD, ...ROW_FIELDS[row.kind]] : ROW_FIELDS[row.kind];

/** A member's own check, before its input kind's: the key, required and at most 200 characters, as Go checks it. */
const MEMBER_SCHEMA: Readonly<Record<string, z.ZodType<string, string>>> = {
	source_key: z
		.string()
		.trim()
		.min(1, { error: 'form.required', abort: true })
		.refine((key) => [...key].length <= KEY_MAX, 'form.tooLong')
};

/** The edit form of a row: one string per editable member, checked as the member or its input kind needs. */
export function rowFormSchema(row: Pick<InboxRowDto, 'kind' | 'source_key'>) {
	const shape: Record<string, z.ZodType<string, string>> = Object.fromEntries(
		rowFields(row).map((f) => [
			f.member,
			MEMBER_SCHEMA[f.member] ?? CELL_SCHEMA[f.input] ?? z.string()
		])
	);
	return z.object(shape);
}
