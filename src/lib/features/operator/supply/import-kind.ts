/**
 * The contacts kind of import: a file of people who may buy, added unverified. Strict (Go takes a chunk whole or not
 * at all) and keyed by mobile. Nothing in a file verifies anyone: that is a call, or the approval of the whole upload.
 */
import {
	recogniseTemplate,
	sendChunk,
	TEMPLATES,
	type DraftRow,
	type ImportField,
	type ImportKind
} from '#lib/features/imports/index.ts';
import type { ContactImportRow } from '#lib/api/generated/contract/platform.ts';
import { tidyPhone } from '#lib/utils/indian-formats.ts';
import {
	BUSINESS_TYPE_LABEL,
	BUY_TIMELINE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	ORDER_VALUE_LABEL
} from '#lib/utils/lead-profile-labels.ts';
import type { z } from 'zod';

export type ContactsFileRow = z.input<typeof ContactImportRow>;
type Row = ContactsFileRow;

const field = (
	key: string,
	label: string,
	aliases: readonly string[] = [],
	{ required = true, editor = 'text' as ImportField['editor'] } = {}
): ImportField => ({ key, label, required, aliases, editor });

const optional = { required: false };

// in the template's order (`TEMPLATES.contacts`)
const FIELDS: readonly ImportField[] = [
	field('contact_name', 'Contact name', ['name', 'full name']),
	field('mobile_e164', 'Mobile', ['phone', 'mobile number', 'contact number'], { editor: 'phone' }),
	field('email', 'Email', ['e-mail'], { ...optional, editor: 'email' }),
	field('pincode', 'PIN code', ['pincode', 'pin']),
	field('city', 'City', ['town']),
	field('district', 'District'),
	field('state', 'State'),
	field('street', 'Address', ['street'], optional),
	field('has_drug_licence', 'Drug licence', ['dl'], optional),
	field('has_gst', 'GST', [], optional),
	field('gst_number', 'GST number', ['gstin'], optional),
	field('has_pan', 'PAN', [], optional),
	field('pan_number', 'PAN number', [], optional),
	field('business_type', 'Business type', ['business']),
	field('medicine_system', 'Medicine system', ['system']),
	field('product_ranges', 'Product ranges', ['products'], { ...optional, editor: 'tags' }),
	field('dosage_forms', 'Dosage forms', ['forms'], { ...optional, editor: 'tags' }),
	field('order_value', 'Expected order', ['order value']),
	field('buy_timeline', 'Wants to buy', ['buy timeline'])
];

const YES = new Set(['yes', 'y', 'true', '1']);
const NO = new Set(['', 'no', 'n', 'false', '0']);
const FLAGS = ['has_drug_licence', 'has_gst', 'has_pan'] as const;

const ERROR_COPY: Record<string, string> = {
	contact_duplicate: 'This number is already a contact or a lead.',
	do_not_contact: 'This number is on the do not contact list.',
	invalid_lead_form: "These details can't make a lead. Check the row."
};

const text = (value: string | undefined) => (value ?? '').trim();

/** A choice written as its words or as Go's value, any case. Anything else travels as typed, for Go to name. */
function choice(table: Readonly<Record<string, string>>, value: string | undefined): string {
	const typed = text(value);
	const wanted = typed.toLowerCase();
	const found = Object.entries(table).find(
		([wire, label]) => wire.toLowerCase() === wanted || label.toLowerCase() === wanted
	);
	return found ? found[0] : typed;
}

const list = (value: string | undefined) =>
	text(value)
		.split(/[,;]/)
		.map((part) => part.trim())
		.filter(Boolean);

const mobileOf = (value: string | undefined) => tidyPhone(text(value));

const sent = (key: keyof Row, value: string | undefined) =>
	text(value) ? { [key]: text(value) } : {};

function toRow(values: Record<string, string>): Row {
	const flag = (key: (typeof FLAGS)[number]) => YES.has(text(values[key]).toLowerCase());
	return {
		contact_name: text(values.contact_name),
		mobile_e164: mobileOf(values.mobile_e164),
		...sent('email', values.email),
		pincode: text(values.pincode),
		city: text(values.city),
		district: text(values.district),
		state: text(values.state),
		...sent('street', values.street),
		has_drug_licence: flag('has_drug_licence'),
		has_gst: flag('has_gst'),
		...sent('gst_number', values.gst_number),
		has_pan: flag('has_pan'),
		...sent('pan_number', values.pan_number),
		business_type: choice(BUSINESS_TYPE_LABEL, values.business_type),
		medicine_system: choice(MEDICINE_SYSTEM_LABEL, values.medicine_system),
		product_ranges: list(values.product_ranges),
		dosage_forms: list(values.dosage_forms),
		order_value: choice(ORDER_VALUE_LABEL, values.order_value),
		buy_timeline: choice(BUY_TIMELINE_LABEL, values.buy_timeline)
	};
}

/** A number twice in the file, and a yes/no cell that says neither, are flagged before anything is sent. */
function localChecks(rows: readonly DraftRow<Row>[]) {
	const mobiles = new Set<string>();
	const found = new Map<number, Record<string, string[]>>();
	for (const row of rows) {
		const errors: Record<string, string[]> = {};
		const mobile = row.row.mobile_e164;
		if (mobile && mobiles.has(mobile)) errors.mobile_e164 = ['duplicate_in_import'];
		mobiles.add(mobile);
		for (const key of FLAGS) {
			const cell = text(row.values[key]).toLowerCase();
			if (!YES.has(cell) && !NO.has(cell)) errors[key] = ['invalid'];
		}
		if (Object.keys(errors).length > 0) found.set(row.index, errors);
	}
	return found;
}

export function contactsImportKind(): ImportKind<Row> {
	const template = TEMPLATES.contacts;
	return {
		key: 'platform_contacts',
		// Go keeps no import log for it: the Uploads view lists the files
		logs: [],
		title: 'contacts',
		noun: 'contact',
		fields: FIELDS,
		valueSets: [],
		template,
		recognise: (found) => recogniseTemplate(FIELDS, template.headers, found),
		toRow,
		order: (rows) => ({ order: rows.map((row) => row.index), groupOf: () => undefined }),
		context: (row) => row.row,
		recheckSet: (index) => [index],
		localChecks,
		errorCopy: ERROR_COPY,
		send: (body, commandId) => sendChunk('/v1/platform/unverified-contacts/bulk', body, commandId)
	};
}
