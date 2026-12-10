/**
 * What a held row is edited by, per kind: a keyed table over Go's bulk rows (`BulkImport*Row`), one entry per member,
 * named by its column in the workbook (docs/import/workbook-v1.md in leadkart-go), so the person fixing a row reads the
 * name they filled in. The source key is never here: a row's key is how the import knows it, and Go refuses to change
 * it (`not_editable`); the kind is the inbox's own.
 *
 * Every value is the text of a cell, as Go parses it (rupees as `1250.50`, whole numbers as `4`, months `2027-03`,
 * dates `2026-04-01`, Yes or No): the form edits the text, so a value Go could not read is still there to correct. The
 * input kind says which keyboard and which hint a field gets (`ROW_INPUTS`), never a branch in a component.
 */
import type { z } from 'zod';
import type {
	BulkImportBatchRow,
	BulkImportProductRow
} from '#lib/api/generated/contract/inventory.ts';
import type {
	BulkImportCustomerRow,
	BulkImportOpeningBillRow
} from '#lib/api/generated/contract/orders.ts';
import type { BulkImportSupplierRow } from '#lib/api/generated/contract/purchase.ts';
import type { TextFormat } from '#lib/utils/indian-formats.ts';
import type { InboxKind } from './schemas';

/** How a cell is typed in the workbook. */
export type RowInput = 'text' | 'choice' | 'whole' | 'yesno' | 'money' | 'month' | 'date';

export interface RowField<Member extends string = string> {
	member: Member;
	/** the workbook column */
	label: string;
	input: RowInput;
	/** the values a choice takes, as the workbook lists them */
	choices?: string;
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
	yesno: { inputmode: 'text', hint: 'Yes or No' },
	money: { inputmode: 'decimal', hint: 'Rupees, as 1250.50' },
	month: { inputmode: 'numeric', hint: 'Year and month, as 2027-03' },
	date: { inputmode: 'numeric', hint: 'As 2026-04-01' }
};

/** The members of a bulk row a person may edit: all but its source key. */
type Editable<S extends z.ZodType> = Exclude<keyof z.input<S> & string, 'source_key'>;

const SUPPLIERS: readonly RowField<Editable<typeof BulkImportSupplierRow>>[] = [
	{ member: 'name', label: 'Name', input: 'text' },
	{
		member: 'kind',
		label: 'Kind',
		input: 'choice',
		choices: 'Manufacturer, Supplier, Packing or Other'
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
	{ member: 'status', label: 'Status', input: 'choice', choices: 'Active or Inactive' }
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
	{ member: 'party_kind', label: 'Party kind', input: 'choice', choices: 'Customer or Supplier' },
	{ member: 'party_key', label: 'Party key', input: 'text' },
	{ member: 'entry', label: 'Entry', input: 'choice', choices: 'Bill or Opening difference' },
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
