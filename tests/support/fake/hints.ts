/**
 * What a field holds when the schema only says `string` or `number`: one table from field NAME to a generator, never
 * per-DTO code. A hint is a candidate: `fake()` keeps it only when the field's own schema accepts it (an enum named
 * `state` refuses "Maharashtra" and falls back to its own values), so a hint can never make a value Go could not send.
 *
 * The fields of one record agree with each other: a lead in Indore has Indore's district, state, PIN and a GSTIN
 * starting 23; a product's generic, composition and pack belong to its brand. That is `RecordScope`: one place, one
 * person, one product per record, picked the first time a field asks, each from its own stream (seeded by the record and the name, so what asks first changes nothing).
 */
import type { Faker } from '@faker-js/faker';
import { futureInstant, pastInstant, dayOf, FAKE_NOW } from './clock.ts';
import {
	CARRIERS,
	DEPARTMENTS,
	DESIGNATIONS,
	GST_RATES_BPS,
	HSN_CODES,
	NOTES,
	PLACES,
	PRODUCTS,
	gstin,
	makerName,
	mobile,
	pan,
	shopName,
	type Place,
	type Product
} from './india.ts';

export interface RecordScope {
	readonly place: Place;
	readonly person: { first: string; last: string };
	readonly product: Product;
	readonly shop: string;
	readonly maker: string;
	readonly pan: string;
}

export interface HintContext {
	f: Faker;
	/** The field's name (for an array element, the array's name). */
	key: string;
	/** The other field names of the object the field is in. */
	siblings: readonly string[];
	record: RecordScope;
}

type Hint = (c: HintContext) => unknown;
/** A factory's own hints, by exact field name; they win over the shared table. */
export type Hints = Readonly<Record<string, Hint>>;

/** One record's people, place and product, each picked on first use from the record's own random stream. */
export function createRecordScope(fakerFor: (name: string) => Faker): RecordScope {
	const memo = new Map<string, unknown>();
	const once = <T>(name: string, make: () => T): T => {
		if (!memo.has(name)) memo.set(name, make());
		return memo.get(name) as T;
	};
	return {
		get place() {
			return once('place', () => fakerFor('place').helpers.arrayElement(PLACES));
		},
		get person() {
			return once('person', () => {
				const f = fakerFor('person');
				return { first: f.person.firstName(), last: f.person.lastName() };
			});
		},
		get product() {
			return once('product', () => fakerFor('product').helpers.arrayElement(PRODUCTS));
		},
		get shop() {
			return once('shop', () => shopName(fakerFor('shop')));
		},
		get maker() {
			return once('maker', () => makerName(fakerFor('maker')));
		},
		get pan() {
			return once('pan', () => pan(fakerFor('pan')));
		}
	};
}

const fullName = ({ record }: HintContext) => `${record.person.first} ${record.person.last}`;
const ascii = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const kebab = (s: string) =>
	s
		.replace(/ Pvt Ltd$/, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
const rupees = (f: Faker, min: number, max: number) => f.number.int({ min, max }) * 100;
const int =
	(min: number, max: number) =>
	({ f }: { f: Faker }): number =>
		f.number.int({ min, max });
/** `n` digits, the first not a zero (a docket or licence number never starts with one). */
const digits = (f: Faker, n: number) =>
	`${f.number.int({ min: 1, max: 9 })}${f.string.numeric(n - 1)}`;
const brandCode = (record: RecordScope) => record.product.name.slice(0, 3).toUpperCase();
const oneOf =
	<T>(values: readonly T[]): Hint =>
	({ f }) =>
		f.helpers.arrayElement(values);
const isAddress = (c: HintContext) => c.siblings.includes('city') || c.siblings.includes('pincode');
/** Keys whose instant is ahead of the clock (a due date, an expiry); every other `_at` is behind it. */
const FUTURE = /^(due|expected|expires|valid_until|next|scheduled)/;
/** A field's instant: an expiry months to two years out, a due date within a fortnight, the rest in the past. */
const when = ({ key, f }: HintContext): string => {
	if (/^expir/.test(key)) return futureInstant(f, 900, 120);
	return FUTURE.test(key) ? futureInstant(f) : pastInstant(f);
};

const PERMISSIONS = [
	'crm.leads.read',
	'crm.leads.manage',
	'orders.orders.read',
	'orders.quotations.read',
	'inventory.catalog.read',
	'inventory.stock.read',
	'identity.users.view'
];

/** First match wins. Exact names before suffix patterns. */
const TABLE: ReadonlyArray<readonly [RegExp, Hint]> = [
	// people
	[/^(first_name|given_name)$/, ({ record }) => record.person.first],
	[/^(last_name|family_name)$/, ({ record }) => record.person.last],
	[/^(contact_name|display_name|full_name|actor_name|assignee_name|holder_name)$/, fullName],
	[/^customer_name$/, ({ record }) => `${record.shop}, ${record.place.city}`],
	[/^(name|business_name|shop_name)$/, ({ record }) => record.shop],
	[/^(company_name|legal_name|manufacturer|manufacturer_name)$/, ({ record }) => record.maker],
	[/^tenant_display_name$/, ({ record }) => record.maker.replace(/ Pvt Ltd$/, '')],
	[
		/(^|_)email$/,
		({ record, f }) =>
			`${ascii(record.person.first)}.${ascii(record.person.last)}${f.number.int(99)}@example.in`
	],
	[/(phone|mobile)(_e164)?$/, ({ f }) => mobile(f)],
	[/^designation$/, oneOf(DESIGNATIONS)],
	[/^department$/, oneOf(DEPARTMENTS)],
	[/^device_label$/, oneOf(['Chrome on Windows', 'Safari on iPhone', 'Chrome on Android'])],
	// places and registrations
	[/^(city|place)$/, ({ record }) => record.place.city],
	[/^district$/, ({ record }) => record.place.district],
	[/^state$/, (c) => (isAddress(c) ? c.record.place.state : undefined)],
	[/^state_code$/, ({ record }) => record.place.stateCode],
	// a sale within the record's state (Go always names both, BFF 5k): the heads a record carries are CGST and SGST
	[/^(place_of_supply|company_state_code)$/, ({ record }) => record.place.stateCode],
	[/^(pincode|pin_code)$/, ({ record }) => record.place.pincode],
	[/^street$/, ({ f }) => `${f.number.int({ min: 1, max: 240 })}, Station Road`],
	[/^(gst_number|gstin)$/, ({ record }) => gstin(record.place.stateCode, record.pan)],
	[/^(pan|pan_number)$/, ({ record }) => record.pan],
	[/^drug_licence_number$/, ({ record, f }) => `20B-${record.place.stateCode}-${digits(f, 6)}`],
	[/^manufacturing_licence_number$/, ({ f }) => `HP/MNB/${int(2015, 2025)({ f })}/${digits(f, 4)}`],
	[/^slug$/, ({ record }) => kebab(record.maker)],
	[/^time_zone$/, () => 'Asia/Kolkata'],
	[/^currency$/, () => 'INR'],
	[/^locale$/, () => 'en-IN'],
	[/^date_format$/, () => 'DD/MM/YYYY'],
	// products and stock
	[/^generic_name$/, ({ record }) => record.product.generic],
	[/^composition$/, ({ record }) => record.product.composition],
	[/^(dosage_form|form)$/, ({ record }) => record.product.form],
	[/^pack_size$/, ({ record }) => record.product.pack],
	[/^(product_category|category)$/, ({ record }) => record.product.category],
	[/^product_name$/, ({ record }) => record.product.name],
	[/^description$/, ({ record }) => `${record.product.composition}, ${record.product.pack}`],
	[/^storage_condition$/, () => 'Store below 25 C, away from light'],
	[/^hsn_code$/, oneOf(HSN_CODES)],
	[/^gst_rate_bps$/, oneOf(GST_RATES_BPS)],
	[/^sku$/, ({ record, f }) => `${brandCode(record)}-${digits(f, 3)}`],
	[/^batch_number$/, ({ record, f }) => `${brandCode(record)}${digits(f, 4)}`],
	[/^expiry_month$/, ({ f }) => futureInstant(f, 900, 120).slice(0, 7)],
	[/^expiry_alert_threshold_days$/, oneOf([30, 60, 90])],
	[/^reorder_level$/, int(100, 2000)],
	[/^(quantity|qty)$/, int(1, 50)],
	[/^(quantity_|stock_)/, int(0, 5000)],
	// documents and money
	[/^(number_display|ref)$/, ({ f }) => `SO-${f.number.int({ min: 1000, max: 9999 })}`],
	[/^carrier_name$/, oneOf(CARRIERS)],
	[/^docket_number$/, ({ f }) => digits(f, 10)],
	[/^box_count$/, int(1, 6)],
	[/^weight_grams$/, int(500, 20_000)],
	[/^revision_number$/, int(1, 4)],
	[/^version$/, int(1, 9)],
	[/^hierarchy_level$/, int(1, 6)],
	// a company's password rules: the defaults most companies keep
	[/^min_length$/, int(8, 12)],
	[/^max_failed_attempts$/, oneOf([5, 10])],
	[/^lockout_minutes$/, oneOf([15, 30, 60])],
	// a strip or a bottle costs tens to hundreds of rupees; a bill, a payment or a balance thousands
	[/^(unit_|mrp|purchase|default_sale|rate)\w*_paise$/, ({ f }) => rupees(f, 20, 600)],
	// a bounced cheque's charge is rare: a receivable owes none unless a test says so
	[/^charges_paise$/, () => 0],
	[/_paise$/, ({ f }) => rupees(f, 500, 50_000)],
	[/(^|_)(count|total|waiting|late|open)$/, int(0, 30)],
	[/(reason|notes|note|status_message)$/, oneOf(NOTES)],
	[/^permissions$/, oneOf(PERMISSIONS)],
	// switches whose usual value is not a coin toss
	[/^(is_active|active|sellable)$/, () => true],
	[/^is_(super_admin|super_user|platform|system_default)$/, () => false],
	[/^must_change_password$/, () => false],
	[/^past_printed_expiry$/, () => false],
	// time: an instant for `_at` / `_date` (`fake()` tries its calendar day when the field takes a date), a day for
	// `_day` / `_on`
	[/_(at|date|day|on)$/, (c) => (/_(day|on)$/.test(c.key) ? dayOf(when(c)) : when(c))],
	[/^(as_of|now)$/, () => new Date(FAKE_NOW).toISOString()],
	// any other id the schema does not mark as a uuid is still one
	[/^(id|.+_id)$/, ({ f }) => f.string.uuid()]
];

/** The candidate value for a field: the factory's own hint, else the first matching row of the table. */
export function hintFor(c: HintContext, own: Hints | undefined): unknown {
	const mine = own?.[c.key];
	if (mine) return mine(c);
	const row = TABLE.find(([re]) => re.test(c.key));
	return row ? row[1](c) : undefined;
}
