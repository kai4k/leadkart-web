/**
 * The words of incomplete records (workbook importer), shared by every app that shows one (`MissingFieldsTray`,
 * `MissingFieldNote`) and by "Complete your data": each field a record may miss, each action a gap blocks, and the
 * sentence an action stopped by a missing field says (422 `missing_field`). Go sends codes, never sentences; this is
 * the one place they become English. A field Go adds later keeps its own words (`fssai_licence` → "fssai licence").
 */
import type { MissingAction, MissingField, MissingKind } from '#lib/api/errors.ts';

/** A field's name in a line ("no HSN") and with its article in a sentence ("Add an HSN"). */
interface FieldWords {
	readonly name: string;
	readonly article: 'a' | 'an' | 'the';
}

const w = (name: string, article: FieldWords['article'] = 'a'): FieldWords => ({ name, article });

/** Go's gap fields, per kind (the contract's `?missing=` filters and the company's `missing_fields`). */
const FIELD_WORDS: Readonly<Record<MissingKind, Readonly<Record<string, FieldWords>>>> = {
	product: {
		hsn_code: w('HSN', 'an'),
		gst_rate: w('GST rate'),
		dosage_form: w('dosage form'),
		pack_size: w('pack size'),
		drug_schedule: w('drug schedule')
	},
	batch: {
		expiry_date: w('expiry', 'an'),
		mrp: w('MRP', 'an'),
		purchase_price: w('purchase price'),
		manufacturer_name: w('maker’s name', 'the'),
		manufacturing_licence_number: w('maker’s licence number', 'the')
	},
	supplier: {
		drug_licence: w('drug licence'),
		mfg_licence: w('manufacturing licence')
	},
	customer: {
		phone: w('mobile'),
		pincode: w('PIN code'),
		address: w('address', 'an'),
		state_code: w('state')
	},
	company: {
		gstin: w('GSTIN'),
		state: w('state'),
		pan: w('PAN'),
		drug_licence: w('drug licence'),
		phone: w('phone number'),
		address: w('address', 'an')
	}
};

export function fieldWords(kind: MissingKind, field: string): FieldWords {
	return FIELD_WORDS[kind][field] ?? w(field.replaceAll('_', ' '), 'the');
}

/**
 * What a gap blocks: the verb of the sentence ("to invoice it"), its noun in a line ("blocks invoicing them"), and
 * whether that noun takes the record as its object ("them").
 */
const ACTION_WORDS: Readonly<
	Record<MissingAction, { verb: string; noun: string; takesObject: boolean }>
> = {
	quoting: { verb: 'quote {o}', noun: 'quoting', takesObject: true },
	invoicing: { verb: 'invoice {o}', noun: 'invoicing', takesObject: true },
	selling: { verb: 'sell {o}', noun: 'selling', takesObject: true },
	purchasing: { verb: 'buy {o}', noun: 'buying', takesObject: true },
	calling: { verb: 'call or WhatsApp {o}', noun: 'calls and WhatsApp', takesObject: false },
	dispatch: { verb: 'dispatch to {o}', noun: 'dispatch', takesObject: false },
	receiving_goods: {
		verb: 'receive goods from {o}',
		noun: 'receiving goods from them',
		takesObject: false
	}
};

/** How a sentence refers back to the record: the company does the action itself ("to quote"). */
const OBJECT: Readonly<Record<MissingKind, string>> = {
	product: 'it',
	batch: 'it',
	supplier: 'them',
	customer: 'them',
	company: ''
};

/** The record by its name; one Go sent without a name is "this" record. */
function recordName(m: Pick<MissingField, 'kind' | 'record_name'>): string {
	if (m.kind === 'company') return 'the company profile';
	const name = m.record_name.trim();
	if (m.kind === 'batch') return name ? `batch ${name}` : 'this batch';
	return name || `this ${m.kind}`;
}

const verbOf = (action: MissingAction, kind: MissingKind): string =>
	ACTION_WORDS[action].verb.replace('{o}', OBJECT[kind]).trim();

/** "Add an HSN to NEMOCIN 500 INJ to invoice it": what to fill, where, and what it unblocks. */
export function describeMissing(m: MissingField): string {
	const field = fieldWords(m.kind, m.field);
	return `Add ${field.article} ${field.name} to ${recordName(m)} to ${verbOf(m.action, m.kind)}`;
}

/** "a, b and c". */
function andList(items: readonly string[]): string {
	if (items.length <= 1) return items[0] ?? '';
	return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * What a gap stops: "blocks quoting and invoicing them" (a line about many records), "blocks invoicing it" (one
 * product), "blocks calls and WhatsApp", "blocks nothing" (the gap is only shown). The company is the one doing the
 * action, so it is never the object.
 */
export function blocksText(
	blocks: readonly MissingAction[],
	kind: MissingKind,
	count: 'one' | 'many' = 'many'
): string {
	if (blocks.length === 0) return 'blocks nothing';
	const nouns = blocks.map((a) => ACTION_WORDS[a].noun);
	const object = count === 'many' ? 'them' : OBJECT[kind];
	const takesObject = kind !== 'company' && blocks.every((a) => ACTION_WORDS[a].takesObject);
	return `blocks ${andList(nouns)}${takesObject ? ` ${object}` : ''}`;
}

/** One gap of a record (its `missing_fields`, or the company's): the field and what it blocks. */
export interface MissingGap {
	readonly field: string;
	readonly blocks: readonly MissingAction[];
}

/** One gap as a tray line: "No HSN · blocks quoting and invoicing it". */
export interface MissingItem {
	readonly key: string;
	/** The field's name, as it follows "No": "HSN", "mobile", "expiry". */
	readonly field: string;
	/** What the gap stops: "blocks quoting and invoicing it", or "blocks nothing". */
	readonly reason: string;
	/** It stops an action; a gap that blocks nothing is only shown. */
	readonly blocking: boolean;
}

/** One record's gaps, worded for `MissingFieldsTray`. */
export function missingItems(kind: MissingKind, gaps: readonly MissingGap[]): MissingItem[] {
	return gaps.map((g) => ({
		key: g.field,
		field: fieldWords(kind, g.field).name,
		reason: blocksText(g.blocks, kind, 'one'),
		blocking: g.blocks.length > 0
	}));
}
