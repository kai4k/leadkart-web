/**
 * The LeadKart import workbook v1 (Go's `cmd/import-workbook/workbook/layout.go`, prose twin `docs/import/workbook-v1.md`)
 * as the web reads it: per sheet, its columns (the exact header, the row member it fills, how its cell is read,
 * the choices of a fixed list) and what the web adds (other header names a file may use, the sheet's names, its
 * kinds (a sheet lands as one or more kinds, each with its bulk endpoint and the members and rows it takes; conformance
 * design 4.3), the names of the fields Go's notes and gaps call by a name no column has, the template's
 * example rows). The one keyed table every workbook sheet is built from (`workbook-kind.ts`): a sheet's own import page reads one
 * entry, a whole workbook reads them all in `SHEET_ORDER`. Pure data: `scripts/imports/build-templates.mjs` reads it too.
 *
 * `required` follows Go only: what Go refuses a row without (the source key, the sheet's name column, a batch's product
 * key, an opening bill's party, date and open amount). Nothing is required because a source lacks it. A sheet is read
 * with less (`sheetRequiredHeaders`: the CLI's rule): a row Go refuses is its to judge.
 */
import type { TextFormat } from '#lib/utils/indian-formats.ts';
import type { LandingPath } from './api.ts';

/** How a cell is read (Go's `workbook.Type`): Go parses every value; the web only undoes Excel's formatting. */
export type CellType =
	| 'text'
	| 'money'
	| 'whole'
	| 'date'
	/** A day, or a day and a time (`YYYY-MM-DD HH:MM`): a follow-up's moment. */
	| 'datetime'
	| 'month'
	| 'yesno'
	| 'choice';

/** One column of a sheet: its exact v1 header and the row member it fills. */
export interface SheetColumn {
	header: string;
	member: string;
	type: CellType;
	required?: boolean;
	/** The fixed list a column's values map onto: a choice column's, as the workbook lists them (Go compares loosely). */
	choices?: readonly string[];
	/** Other names a file may give the column (a MARG or Tally export's); the v1 header always matches. */
	aliases?: readonly string[];
	/** A text with a keyboard and tidy-up of its own (GSTIN, PAN, phone, PIN, email): its field is that format's. */
	format?: TextFormat;
	/** Go's own name of the field, where it is not the member: its notes and errors on the row name it so. */
	field?: string;
}

/** The kinds a workbook lands as (Go's `bulkimport.Kind` less `users`): a sheet lands as one or more of them. */
export type WorkbookKindKey =
	| 'suppliers'
	| 'products'
	| 'batches'
	| 'customers'
	| 'customer_accounts'
	| 'opening_receivables'
	| 'opening_payables'
	| 'leads'
	| 'lead_follow_ups';

/**
 * The sheets of the workbooks (a sheet is not a kind: Customers lands as two, Open bills as up to two): the v1
 * workbook's five, and the leads workbook's two.
 */
export type WorkbookSheetKey =
	'suppliers' | 'products' | 'batches' | 'customers' | 'open_bills' | 'leads' | 'lead_follow_ups';

/** A sheet row as the importer holds it: the sheet's non-empty members, each as text. */
export type SheetRow = Readonly<Record<string, string>>;

/**
 * One kind a sheet lands as (docs/import/workbook-v1.md, "How sheets land"): where its rows go (`path`, its retry at
 * `${path}/retry`), which members its row carries (`only`, or every member `except` some: a kind's row is the sheet's
 * members it knows, Go refuses any other), and which rows of the sheet it takes (`accepts`: none, every row).
 */
export interface KindRoute {
	kind: WorkbookKindKey;
	path: LandingPath;
	/** One record of the kind, as a sentence names it. */
	noun: string;
	only?: readonly string[];
	except?: readonly string[];
	accepts?: (row: SheetRow) => boolean;
	/** The kind's own words of a choice column the sheet shares (each side's on-account entry): the rest are Go's `invalid`. */
	choices?: Readonly<Record<string, readonly string[]>>;
}

/**
 * Why a row of a sheet is still to fix and not sent (the field and the code Go would give): no kind takes it (`required`,
 * `invalid`), or a kind that takes it is one the person may not import (`not_permitted`).
 */
export interface Unrouted {
	field: string;
	code: 'required' | 'invalid' | 'not_permitted';
}

export interface WorkbookSheet {
	/** The sheet's name in a v1 workbook. */
	sheet: string;
	/** The column besides Source key that every row needs (Go's `NameColumn`); `''` for none (Open bills). */
	nameColumn: string;
	/** "Import {title}"; `noun` names one row's record. */
	title: string;
	noun: string;
	/** The kinds the sheet lands as, in the order they land (a kind's parent first). */
	kinds: readonly KindRoute[];
	/** Why a row no kind takes is to fix; a sheet every kind takes whole has none. */
	unrouted?: (row: SheetRow) => Unrouted;
	columns: readonly SheetColumn[];
	/** Go's names for fields no column carries (a note's or a gap's), as the person reads them. */
	labels: Readonly<Record<string, string>>;
	/** The headers a sheet is not read without, where it has no Source key column (Go's `Required`): the default is the key and the name. */
	requiredHeaders?: readonly string[];
	template: { file: string; example: readonly Readonly<Record<string, string>>[] };
}

/** The information columns every v1 sheet ends with: read, never sent. */
export const INFO_HEADERS = ['Notes', 'Filled from'] as const;

/**
 * One sheet of a book as its reader takes it (`book/book.ts`): the sheet's name in the file, the columns it is read by
 * (the exact headers), the kind its rows land as, and, for a sheet whose rows belong to another's, the column that
 * names the parent row. The key names the sheet in `WORKBOOK_SHEETS` (a v1 sheet: its routes, its labels).
 */
export interface BookSheetSpec {
	key: WorkbookSheetKey;
	sheet: string;
	columns: readonly SheetColumn[];
	kind: string;
	linkParent?: { sheet: string; column: string };
	/** What the book adds once the sheet is read: keys it makes, members a lookup gives (`finish`). */
	finish?: BookFinish;
}

/** One row of a sheet as a `finish` sees it, and gives it back: the row sent and its warnings. */
export interface FinishRow {
	number: number;
	row: SheetRow;
	warnings: readonly string[];
}

/** What a `finish` may read: the book's lookup sheets (by name) and the sheets read before it (by key). */
export interface FinishContext {
	lookups: ReadonlyMap<string, readonly Readonly<Record<string, string>>[]>;
	sheets: ReadonlyMap<WorkbookSheetKey, readonly FinishRow[]>;
}

/** A sheet's own last step in a book: its rows after the read, same count and order (pure). */
export type BookFinish = (
	rows: readonly FinishRow[],
	context: FinishContext
) => readonly Pick<FinishRow, 'row' | 'warnings'>[];

/** A sheet a book carries to look things up in (a team list): read, never sent. Its columns are the headers kept. */
export interface BookLookupSpec {
	sheet: string;
	columns: readonly string[];
}

/**
 * A workbook's own rules for its reader: the Read me sheet and the labels on it that carry the version and the
 * cut-over date, the sheets read (in link order) and the lookups. `V1_BOOK` is the importer's v1 workbook.
 */
export interface BookSpec {
	readme: string;
	versionHeader: string;
	version: string;
	cutOverHeader?: string;
	sheets: readonly BookSheetSpec[];
	lookups?: readonly BookLookupSpec[];
	/** Sheets the book carries for other uses (a dropdown list): ignored, with no warning. */
	ignored?: readonly string[];
	/** What the Upload step names the book (the drop zone's hint, a refusal's list of sheets). */
	words?: { hint: string; title: string; template?: string };
}

/** The order a workbook lands its sheets in: a key only names a record of an earlier sheet. */
export const SHEET_ORDER = [
	'suppliers',
	'products',
	'batches',
	'customers',
	'open_bills'
] as const satisfies readonly WorkbookSheetKey[];

/** The v1 workbook's sheets: the ones with a page of their own (the single-sheet import). */
export type V1SheetKey = (typeof SHEET_ORDER)[number];

/** A party kind as Go compares it: its letters, trimmed and lower case. */
const partyKind = (row: SheetRow): string => (row.party_kind ?? '').trim().toLowerCase();

const sourceKey = (...aliases: string[]): SheetColumn => ({
	header: 'Source key',
	member: 'source_key',
	type: 'text',
	required: true,
	aliases: ['Key', ...aliases]
});

const GSTIN: SheetColumn = {
	header: 'GSTIN',
	member: 'gstin',
	type: 'text',
	aliases: ['GST number', 'GST no', 'GSTIN no'],
	format: 'gstin'
};
const PAN: SheetColumn = {
	header: 'PAN',
	member: 'pan',
	type: 'text',
	aliases: ['PAN no'],
	format: 'pan'
};
const CITY: SheetColumn = { header: 'City', member: 'city', type: 'text', aliases: ['Town'] };
const PIN: SheetColumn = {
	header: 'PIN',
	member: 'pincode',
	type: 'text',
	aliases: ['Pincode', 'PIN code', 'Postal code'],
	format: 'pincode'
};
const STATE: SheetColumn = { header: 'State', member: 'state', type: 'text' };
const MOBILE: SheetColumn = {
	header: 'Mobile',
	member: 'phone',
	type: 'text',
	aliases: ['Phone', 'Mobile no', 'Contact no'],
	format: 'phone'
};
const EMAIL: SheetColumn = {
	header: 'Email',
	member: 'email',
	type: 'text',
	aliases: ['E-mail', 'Email address'],
	format: 'email'
};

// the columns a customer and a lead share (a lead is a prospect with the same profile)
const CONTACT_NAME: SheetColumn = {
	header: 'Contact name',
	member: 'contact_person',
	type: 'text',
	aliases: ['Contact person', 'Contact']
};
const ADDRESS_1: SheetColumn = {
	header: 'Address 1',
	member: 'address_line1',
	type: 'text',
	aliases: ['Address']
};
const ADDRESS_2: SheetColumn = { header: 'Address 2', member: 'address_line2', type: 'text' };
const DISTRICT: SheetColumn = { header: 'District', member: 'district', type: 'text' };
const DRUG_LICENCES: SheetColumn = {
	header: 'Drug licence numbers',
	member: 'drug_licence_numbers',
	type: 'text',
	aliases: ['Drug licence', 'DL no', 'Drug license']
};
const BUSINESS_TYPE: SheetColumn = {
	header: 'Business type',
	member: 'business_type',
	type: 'text',
	aliases: ['Party type']
};
const MEDICINE_SYSTEM: SheetColumn = {
	header: 'Medicine system',
	member: 'medicine_system',
	type: 'text'
};
// the member who owns the record: by the mobile an admin gave them, or their sign-in email
const OWNER_MOBILE: SheetColumn = {
	header: 'Owner mobile',
	member: 'owner_mobile',
	type: 'text',
	aliases: ['Owner phone', 'MR mobile'],
	format: 'phone'
};
const OWNER_EMAIL: SheetColumn = {
	header: 'Owner email',
	member: 'owner_email',
	type: 'text',
	aliases: ['MR email'],
	format: 'email'
};

export const WORKBOOK_SHEETS: Readonly<Record<WorkbookSheetKey, WorkbookSheet>> = {
	suppliers: {
		sheet: 'Suppliers',
		nameColumn: 'Name',
		title: 'suppliers',
		noun: 'supplier',
		kinds: [{ kind: 'suppliers', path: '/v1/purchase/suppliers/bulk', noun: 'supplier' }],
		columns: [
			/*#__PURE__*/ sourceKey('Supplier code', 'Party code', 'Code'),
			{
				header: 'Name',
				member: 'name',
				type: 'text',
				required: true,
				aliases: ['Supplier name', 'Party name', 'Supplier']
			},
			{
				header: 'Kind',
				member: 'kind',
				type: 'choice',
				choices: ['Manufacturer', 'Supplier', 'Packing', 'Other'],
				aliases: ['Supplier kind', 'Type']
			},
			{ header: 'Address 1', member: 'address_1', type: 'text', aliases: ['Address'] },
			{ header: 'Address 2', member: 'address_2', type: 'text' },
			{ header: 'Address 3', member: 'address_3', type: 'text' },
			CITY,
			PIN,
			STATE,
			GSTIN,
			PAN,
			{
				header: 'Drug licence',
				member: 'drug_licence',
				type: 'text',
				aliases: ['DL no', 'Drug license', 'Drug licence no']
			},
			{
				header: 'Manufacturing licence',
				member: 'mfg_licence',
				type: 'text',
				aliases: ['Mfg licence', 'Manufacturing license']
			},
			MOBILE,
			EMAIL,
			{
				header: 'Payment terms (days)',
				member: 'payment_terms_days',
				type: 'whole',
				aliases: ['Payment terms', 'Credit days']
			},
			{ header: 'Status', member: 'status', type: 'choice', choices: ['Active', 'Inactive'] }
		],
		labels: {},
		template: {
			file: '/import-templates/suppliers.xlsx',
			example: [
				{
					source_key: 'S001',
					name: 'Zenlabs Ethica Ltd',
					kind: 'Manufacturer',
					address_1: 'Plot 12, Industrial Area Phase 2',
					city: 'Panchkula',
					pincode: '134113',
					state: 'Haryana',
					gstin: '06AABCZ1234F1Z5',
					pan: 'AABCZ1234F',
					drug_licence: 'HR-PKL-2021-0458',
					mfg_licence: 'MB/21/1093',
					phone: '9876543210',
					email: 'orders@zenlabs.example.com',
					payment_terms_days: '45',
					status: 'Active'
				},
				{
					source_key: 'S002',
					name: 'Shree Packaging Co',
					kind: 'Packing',
					city: 'Ahmedabad',
					state: 'Gujarat',
					phone: '9824012345',
					payment_terms_days: '30',
					status: 'Active'
				}
			]
		}
	},
	products: {
		sheet: 'Products',
		nameColumn: 'Name',
		title: 'medicines',
		noun: 'medicine',
		kinds: [{ kind: 'products', path: '/v1/inventory/products/bulk', noun: 'medicine' }],
		columns: [
			/*#__PURE__*/ sourceKey('Item code', 'Product code', 'Code'),
			{
				header: 'Name',
				member: 'name',
				type: 'text',
				required: true,
				aliases: ['Product name', 'Item name', 'Product', 'Item']
			},
			{ header: 'SKU', member: 'sku', type: 'text' },
			{ header: 'Packing', member: 'pack_size', type: 'text', aliases: ['Pack', 'Pack size'] },
			{ header: 'Dosage form', member: 'dosage_form', type: 'text', aliases: ['Form'] },
			{ header: 'HSN', member: 'hsn_code', type: 'text', aliases: ['HSN code', 'HSN/SAC'] },
			{
				header: 'GST %',
				member: 'gst_percent',
				type: 'text',
				aliases: ['GST', 'GST rate', 'Tax %'],
				field: 'gst_rate'
			},
			{ header: 'Own brand', member: 'own_brand', type: 'yesno' },
			// text in the workbook, a fixed list in Go: matched as one
			{ header: 'Status', member: 'status', type: 'text', choices: ['Active', 'Inactive'] },
			{ header: 'Category', member: 'category', type: 'text', aliases: ['Product category'] },
			{
				header: 'Salt / composition',
				member: 'composition',
				type: 'text',
				aliases: ['Composition', 'Salt', 'Generic name']
			},
			{ header: 'Drug schedule', member: 'drug_schedule', type: 'text', aliases: ['Schedule'] },
			{
				header: 'Sale rate (₹)',
				member: 'default_sale_rate',
				type: 'money',
				aliases: ['Sale rate', 'Rate', 'PTR']
			},
			{
				header: 'Contract manufacturer',
				member: 'manufacturer',
				type: 'text',
				aliases: ['Manufacturer']
			},
			{ header: 'Contract manufacturer key', member: 'manufacturer_key', type: 'text' }
		],
		labels: {},
		template: {
			file: '/import-templates/medicines.xlsx',
			example: [
				{
					source_key: 'P001',
					name: 'Paracetamol 650 mg tablet',
					sku: 'PCM650',
					pack_size: '10 x 15',
					dosage_form: 'Tablet',
					hsn_code: '30049099',
					gst_percent: '5',
					own_brand: 'Yes',
					status: 'Active',
					category: 'Analgesic',
					composition: 'Paracetamol 650 mg',
					drug_schedule: 'H',
					default_sale_rate: '24.50',
					manufacturer: 'Zenlabs Ethica Ltd',
					manufacturer_key: 'S001'
				},
				{
					source_key: 'P002',
					name: 'Cefixime 200 mg tablet',
					pack_size: '10 x 10',
					dosage_form: 'Tablet',
					hsn_code: '30042019',
					gst_percent: '5',
					own_brand: 'No',
					status: 'Active',
					composition: 'Cefixime 200 mg',
					drug_schedule: 'H',
					default_sale_rate: '96.00'
				}
			]
		}
	},
	batches: {
		sheet: 'Batches',
		nameColumn: 'Batch number',
		title: 'batches',
		noun: 'batch',
		kinds: [{ kind: 'batches', path: '/v1/inventory/batches/bulk', noun: 'batch' }],
		columns: [
			/*#__PURE__*/ sourceKey('Batch code'),
			{
				header: 'Product key',
				member: 'product_key',
				type: 'text',
				required: true,
				aliases: ['Item code', 'Product code']
			},
			{
				header: 'Batch number',
				member: 'batch_number',
				type: 'text',
				required: true,
				aliases: ['Batch', 'Batch no']
			},
			{
				header: 'Expiry (YYYY-MM)',
				member: 'expiry',
				type: 'month',
				aliases: ['Expiry', 'Exp'],
				field: 'expiry_date'
			},
			{
				header: 'Mfg date',
				member: 'manufacture_date',
				type: 'date',
				aliases: ['Manufacturing date', 'Mfg']
			},
			{ header: 'MRP (₹)', member: 'mrp', type: 'money', aliases: ['MRP'] },
			{
				header: 'Purchase rate (₹)',
				member: 'purchase_price',
				type: 'money',
				aliases: ['Purchase rate', 'Purchase price', 'Cost']
			},
			{
				header: 'Opening stock',
				member: 'opening_stock',
				type: 'whole',
				aliases: ['Opening qty', 'Stock', 'Quantity']
			},
			{ header: 'Manufacturer', member: 'manufacturer_name', type: 'text' },
			{ header: 'Manufacturer key', member: 'manufacturer_key', type: 'text' },
			{
				header: 'Manufacturing licence',
				member: 'manufacturing_licence_number',
				type: 'text',
				aliases: ['Mfg licence']
			}
		],
		labels: {},
		template: {
			file: '/import-templates/batches.xlsx',
			example: [
				{
					source_key: 'B001',
					product_key: 'P001',
					batch_number: 'PCM2405A',
					expiry: '2027-04',
					manufacture_date: '2025-05-10',
					mrp: '30.00',
					purchase_price: '18.40',
					opening_stock: '1200',
					manufacturer_name: 'Zenlabs Ethica Ltd',
					manufacturer_key: 'S001',
					manufacturing_licence_number: 'MB/21/1093'
				},
				{
					source_key: 'B002',
					product_key: 'P002',
					batch_number: 'CFX2411',
					expiry: '2026-10',
					mrp: '118.00',
					purchase_price: '71.25',
					opening_stock: '300'
				}
			]
		}
	},
	customers: {
		sheet: 'Customers',
		nameColumn: 'Name',
		title: 'customers',
		noun: 'customer',
		// every row lands as a customer (CRM), then as the customer's credit account (Orders), which names it by the same key
		kinds: [
			{
				kind: 'customers',
				path: '/v1/crm/customers/bulk',
				noun: 'customer',
				except: ['credit_limit', 'terms_days']
			},
			{
				kind: 'customer_accounts',
				path: '/v1/orders/customer-accounts/bulk',
				noun: 'customer account',
				only: ['source_key', 'credit_limit', 'terms_days']
			}
		],
		columns: [
			/*#__PURE__*/ sourceKey('Customer code', 'Party code', 'Code'),
			{
				header: 'Name',
				member: 'name',
				type: 'text',
				required: true,
				aliases: ['Customer name', 'Party name', 'Firm name']
			},
			CONTACT_NAME,
			ADDRESS_1,
			ADDRESS_2,
			CITY,
			DISTRICT,
			PIN,
			STATE,
			GSTIN,
			PAN,
			DRUG_LICENCES,
			MOBILE,
			EMAIL,
			{
				header: 'Credit limit (₹)',
				member: 'credit_limit',
				type: 'money',
				aliases: ['Credit limit']
			},
			{
				header: 'Terms (days)',
				member: 'terms_days',
				type: 'whole',
				aliases: ['Credit days', 'Payment terms']
			},
			BUSINESS_TYPE,
			MEDICINE_SYSTEM,
			OWNER_MOBILE,
			OWNER_EMAIL
		],
		labels: { address: 'Address', state_code: 'State' },
		template: {
			file: '/import-templates/customers.xlsx',
			example: [
				{
					source_key: 'C001',
					name: 'Sharma Medicals',
					contact_person: 'Rakesh Sharma',
					address_line1: 'Shop 4, Gandhi Market',
					city: 'Indore',
					district: 'Indore',
					pincode: '452001',
					state: 'Madhya Pradesh',
					gstin: '23ABCPS1234K1Z2',
					drug_licence_numbers: '20B/IND/1234, 21B/IND/1234',
					phone: '9893012345',
					credit_limit: '50000',
					terms_days: '30',
					business_type: 'Retailer',
					medicine_system: 'Allopathy',
					owner_mobile: '9876500001'
				},
				{
					source_key: 'C002',
					name: 'City Care Hospital',
					city: 'Bhopal',
					state: 'Madhya Pradesh',
					phone: '9755098765',
					email: 'purchase@citycare.example.com',
					business_type: 'Hospital',
					owner_email: 'arjun.patel@example.com'
				}
			]
		}
	},
	leads: {
		sheet: 'Leads',
		nameColumn: 'Name',
		title: 'leads',
		noun: 'lead',
		// `Owner name` is read, never sent: the book gives it as the owner's mobile or email (`teamLookup`)
		kinds: [{ kind: 'leads', path: '/v1/crm/leads/bulk', noun: 'lead', except: ['owner_name'] }],
		columns: [
			/*#__PURE__*/ sourceKey('Lead code', 'Code'),
			{
				header: 'Name',
				member: 'name',
				type: 'text',
				required: true,
				aliases: ['Lead name', 'Firm name']
			},
			CONTACT_NAME,
			MOBILE,
			EMAIL,
			ADDRESS_1,
			ADDRESS_2,
			CITY,
			DISTRICT,
			PIN,
			STATE,
			GSTIN,
			PAN,
			DRUG_LICENCES,
			{ header: 'Has drug licence', member: 'has_drug_licence', type: 'yesno' },
			{ header: 'Has GST', member: 'has_gst', type: 'yesno' },
			BUSINESS_TYPE,
			MEDICINE_SYSTEM,
			{
				header: 'Order value',
				member: 'order_value',
				type: 'choice',
				choices: ['Below 5000', 'Upto 25000', 'Upto 50000', 'Above 50000']
			},
			{
				header: 'Buying within',
				member: 'buy_timeline',
				type: 'choice',
				choices: ['Within week', 'Within 15 days', 'Within month']
			},
			{ header: 'Product ranges', member: 'product_ranges', type: 'text' },
			{ header: 'Dosage forms', member: 'dosage_forms', type: 'text' },
			{
				header: 'Stage',
				member: 'stage',
				type: 'choice',
				choices: ['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost']
			},
			{
				header: 'Temperature',
				member: 'temperature',
				type: 'choice',
				choices: ['hot', 'warm', 'cold', 'dead']
			},
			{ header: 'Lost reason', member: 'lost_reason', type: 'text' },
			{ header: 'Next follow-up', member: 'next_follow_up', type: 'datetime' },
			{ header: 'Owner name', member: 'owner_name', type: 'text' },
			OWNER_MOBILE,
			OWNER_EMAIL,
			{ header: 'Lead notes', member: 'notes', type: 'text' }
		],
		labels: { address: 'Address', state_code: 'State' },
		template: {
			file: '/import-templates/leads.xlsx',
			example: [
				{
					source_key: 'L001',
					name: 'Gupta Medical Hall',
					contact_person: 'Anil Gupta',
					phone: '9893011111',
					city: 'Indore',
					pincode: '452001',
					state: 'Madhya Pradesh',
					has_drug_licence: 'Yes',
					has_gst: 'Yes',
					business_type: 'Retailer',
					medicine_system: 'Allopathy',
					order_value: 'Upto 25000',
					buy_timeline: 'Within 15 days',
					product_ranges: 'Cardiac, Diabetic',
					dosage_forms: 'Tablet; Syrup',
					stage: 'interested',
					temperature: 'hot',
					next_follow_up: '2027-01-15 11:30',
					owner_name: 'Meera Sharma',
					notes: 'Asked for a PCD rate list.'
				},
				{
					source_key: 'L002',
					name: 'Rao Pharma Agency',
					phone: '9755022222',
					city: 'Bhopal',
					state: 'Madhya Pradesh',
					stage: 'lost',
					temperature: 'dead',
					lost_reason: 'Went with a local supplier',
					owner_name: 'Arjun Patel'
				}
			]
		}
	},
	lead_follow_ups: {
		sheet: 'Follow-ups',
		nameColumn: '',
		title: 'follow-ups',
		noun: 'follow-up',
		kinds: [{ kind: 'lead_follow_ups', path: '/v1/crm/follow-ups/bulk', noun: 'follow-up' }],
		// a sheet without its Source key column is still read, so its rows are held and not lost
		requiredHeaders: ['Lead key', 'Date'],
		columns: [
			/*#__PURE__*/ sourceKey('Call key', 'Follow-up key'),
			{ header: 'Lead key', member: 'lead_key', type: 'text', required: true, aliases: ['Lead'] },
			{ header: 'Date', member: 'date', type: 'datetime', required: true, aliases: ['Called on'] },
			{ header: 'Outcome', member: 'outcome', type: 'text', aliases: ['Result'] },
			{ header: 'Notes', member: 'notes', type: 'text' },
			{ header: 'By', member: 'by_name', type: 'text', aliases: ['Called by', 'Member'] }
		],
		labels: {},
		template: {
			file: '/import-templates/leads.xlsx',
			example: [
				{
					source_key: 'F001',
					lead_key: 'L001',
					date: '2026-12-10 11:00',
					outcome: 'connected',
					notes: 'Wants the cardiac range first.',
					by_name: 'Meera Sharma'
				},
				{
					source_key: 'F002',
					lead_key: 'L001',
					date: '2026-12-12 16:30',
					outcome: 'callback requested',
					notes: 'Call after the weekend.',
					by_name: 'Meera Sharma'
				},
				{
					source_key: 'F003',
					lead_key: 'L002',
					date: '2026-12-05',
					outcome: 'not interested',
					by_name: 'Arjun Patel'
				}
			]
		}
	},
	open_bills: {
		sheet: 'Open bills',
		// none: a bill number is optional (a difference has none, an on-account entry's may not, a bill without one
		// lands incomplete; Go's layout, lane OA)
		nameColumn: '',
		title: 'open bills',
		noun: 'open bill',
		// a customer's bill is a receivable (Orders), a supplier's a payable (Purchase); the row drops its party kind
		kinds: [
			{
				kind: 'opening_receivables',
				path: '/v1/orders/opening-receivables/bulk',
				noun: 'open bill',
				except: ['party_kind'],
				accepts: (row) => partyKind(row) === 'customer',
				choices: { entry: ['Bill', 'Opening difference', 'On-account receipt'] }
			},
			{
				kind: 'opening_payables',
				path: '/v1/purchase/opening-payables/bulk',
				noun: 'open bill',
				except: ['party_kind'],
				accepts: (row) => partyKind(row) === 'supplier',
				choices: { entry: ['Bill', 'Opening difference', 'On-account payment'] }
			}
		],
		// a blank or unknown party kind is held by neither: still to fix, as Go would judge it
		unrouted: (row) => ({
			field: 'party_kind',
			code: partyKind(row) === '' ? 'required' : 'invalid'
		}),
		columns: [
			/*#__PURE__*/ sourceKey('Bill code'),
			{
				header: 'Party kind',
				member: 'party_kind',
				type: 'choice',
				required: true,
				choices: ['Customer', 'Supplier']
			},
			{
				header: 'Party key',
				member: 'party_key',
				type: 'text',
				required: true,
				aliases: ['Party code', 'Customer code', 'Supplier code']
			},
			// a receipt or payment the old books never set against a bill (lane OA): a credit, each side its own
			{
				header: 'Entry',
				member: 'entry',
				type: 'choice',
				choices: ['Bill', 'Opening difference', 'On-account receipt', 'On-account payment']
			},
			{
				header: 'Bill number',
				member: 'bill_number',
				type: 'text',
				aliases: ['Bill no', 'Invoice no']
			},
			{
				header: 'Bill date',
				member: 'bill_date',
				type: 'date',
				required: true,
				aliases: ['Invoice date', 'Date']
			},
			{ header: 'Due date', member: 'due_date', type: 'date' },
			{
				header: 'Bill amount (₹)',
				member: 'bill_amount',
				type: 'money',
				aliases: ['Bill amount', 'Invoice amount']
			},
			{
				header: 'Open amount (₹)',
				member: 'open_amount',
				type: 'money',
				required: true,
				aliases: ['Open amount', 'Balance', 'Outstanding', 'Pending amount']
			}
		],
		labels: {},
		template: {
			file: '/import-templates/open-bills.xlsx',
			example: [
				{
					source_key: 'OB001',
					party_kind: 'Customer',
					party_key: 'C001',
					entry: 'Bill',
					bill_number: 'INV/24-25/0912',
					bill_date: '2025-02-14',
					due_date: '2025-03-16',
					bill_amount: '18450.00',
					open_amount: '6450.00'
				},
				{
					source_key: 'OB002',
					party_kind: 'Supplier',
					party_key: 'S001',
					entry: 'Opening difference',
					bill_date: '2025-03-31',
					open_amount: '1250.00'
				},
				{
					source_key: 'OB003',
					party_kind: 'Customer',
					party_key: 'C001',
					entry: 'On-account receipt',
					bill_number: 'RCPT/0417',
					bill_date: '2025-03-20',
					open_amount: '-2000.00'
				},
				{
					source_key: 'OB004',
					party_kind: 'Supplier',
					party_key: 'S001',
					entry: 'On-account payment',
					bill_date: '2025-03-25',
					open_amount: '-1500.00'
				}
			]
		}
	}
};

/** The v1 workbook, as its reader takes it: the Read me, version 1, the cut-over date and the sheets of `SHEET_ORDER`. */
export const V1_BOOK: BookSpec = {
	readme: 'Read me',
	versionHeader: 'Workbook version',
	version: '1',
	cutOverHeader: 'Cut-over date',
	sheets: SHEET_ORDER.map((key) => ({
		key,
		sheet: WORKBOOK_SHEETS[key].sheet,
		columns: WORKBOOK_SHEETS[key].columns,
		kind: key
	}))
};

/**
 * The headers a sheet is not read without (Go's `Required`, `workbook-v1.md`): Source key, and the name column when
 * every row needs one (Open bills has none: a bill number is optional).
 */
export function sheetRequiredHeaders(sheet: WorkbookSheet): string[] {
	if (sheet.requiredHeaders) return [...sheet.requiredHeaders];
	const name = sheet.columns.find((c) => c.header === sheet.nameColumn);
	return name?.required ? ['Source key', sheet.nameColumn] : ['Source key'];
}

/** The leads workbook's sheets, in link order: a follow-up names a lead of the Leads sheet. */
const LEADS_SHEET_ORDER = [
	'leads',
	'lead_follow_ups'
] as const satisfies readonly WorkbookSheetKey[];

/** Every sheet that lands kinds: the v1 workbook's, then the leads workbook's. */
const EVERY_SHEET: readonly WorkbookSheetKey[] = [...SHEET_ORDER, ...LEADS_SHEET_ORDER];

/** The kinds the workbooks land as, in link order: each sheet's kinds in turn. */
export const KIND_ORDER: readonly WorkbookKindKey[] = EVERY_SHEET.flatMap((key) =>
	WORKBOOK_SHEETS[key].kinds.map((route) => route.kind)
);

/** One value per workbook kind (a keyed table built from the kind), in link order. */
export function perKind<T>(of: (key: WorkbookKindKey) => T): Record<WorkbookKindKey, T> {
	return Object.fromEntries(KIND_ORDER.map((key) => [key, of(key)])) as Record<WorkbookKindKey, T>;
}

/** The sheet each kind lands from, and the kind's route in it. */
export const SHEET_OF_KIND = {} as Record<WorkbookKindKey, WorkbookSheetKey>;
const ROUTES = {} as Record<WorkbookKindKey, KindRoute>;
for (const key of EVERY_SHEET)
	for (const route of WORKBOOK_SHEETS[key].kinds) {
		SHEET_OF_KIND[route.kind] = key;
		ROUTES[route.kind] = route;
	}

/** A kind's route in its sheet. */
export const kindRoute = (kind: WorkbookKindKey): KindRoute => ROUTES[kind];

/** Whether a route's row carries the sheet's member (`source_key` always). */
/**
 * The member a draft row carries (never sent) naming the kinds that have answered it already, commas apart: a kind in it
 * is not sent the row again (`workbook-route.ts`). No kind carries it, whatever its `only` / `except`.
 */
export const ANSWERED = 'answered';

export function routeCarries(route: KindRoute, member: string): boolean {
	if (member === 'source_key') return true;
	if (member === ANSWERED) return false;
	if (route.only) return route.only.includes(member);
	return !(route.except?.includes(member) ?? false);
}

/** A kind's fields as `sheetNames` reads them: the columns of its row, and its sheet's names of Go's other fields. */
export function kindNames(kind: WorkbookKindKey): Pick<WorkbookSheet, 'columns' | 'labels'> {
	return { columns: kindColumns(kind), labels: WORKBOOK_SHEETS[SHEET_OF_KIND[kind]].labels };
}

/** The columns of a kind's row: its sheet's, less the members the kind does not carry. */
export function kindColumns(kind: WorkbookKindKey): SheetColumn[] {
	const route = kindRoute(kind);
	return WORKBOOK_SHEETS[SHEET_OF_KIND[kind]].columns
		.filter((c) => routeCarries(route, c.member))
		.map((c) => {
			const own = route.choices?.[c.member];
			return own ? { ...c, choices: own } : c;
		});
}

/** A sheet's header row as a template writes it: its columns' headers, in order (never the information columns). */
export function sheetHeaders(sheet: WorkbookSheet): string[] {
	return sheet.columns.map((column) => column.header);
}

/** A template's example row as cells under `sheetHeaders`: an absent member is an empty cell. */
export function exampleCells(sheet: WorkbookSheet): string[][] {
	return sheet.template.example.map((row) =>
		sheet.columns.map((column) => row[column.member] ?? '')
	);
}
