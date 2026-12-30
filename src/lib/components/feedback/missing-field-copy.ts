/**
 * The sentences of incomplete records (workbook importer), shared by every app that shows one (`MissingFieldsTray`,
 * `MissingFieldNote`) and by "Complete your data": each action a gap blocks, and the sentence an action stopped by a
 * missing field says (422 `missing_field`), over the field names of `missing-field-words.ts`. Go sends codes, never
 * sentences; these two files are where they become English.
 */
import type { MissingAction, MissingField } from '#lib/api/api-errors.ts';
import { CUSTOMER_WORDS } from './customer-words.ts';
import { COMPANY_WORDS, type FieldWords, type GapKind } from './missing-field-words.ts';
import { OPENING_WORDS } from './opening-words.ts';
import { BATCH_WORDS, PRODUCT_WORDS } from './stock-words.ts';
import { SUPPLIER_WORDS } from './supplier-words.ts';

const WORDS: Readonly<Partial<Record<string, Readonly<Record<string, FieldWords>>>>> = {
	product: PRODUCT_WORDS,
	batch: BATCH_WORDS,
	supplier: SUPPLIER_WORDS,
	customer: CUSTOMER_WORDS,
	company: COMPANY_WORDS,
	opening_receivable: OPENING_WORDS,
	opening_payable: OPENING_WORDS
};

/** A field's words; one Go added after this build keeps its own ("fssai_licence" → "the fssai licence"). */
export function fieldWords(kind: GapKind, field: string): Required<FieldWords> {
	const known = WORDS[kind]?.[field];
	return known
		? { name: known.name, article: known.article ?? 'a' }
		: { name: field.replaceAll('_', ' '), article: 'the' };
}

/**
 * What a gap blocks: the verb of the sentence ("to invoice it"), its noun in a line ("blocks invoicing them"), and
 * whether that noun takes the record as its object ("them").
 */
type ActionWords = { verb: string; noun: string; takesObject: boolean };
const ACTION_WORDS: Readonly<Record<MissingAction, ActionWords>> = {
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

/** An action Go added after this build: its own words ("stock_transfer" → "stock transfer"), without an object. */
const actionWords = (a: MissingAction): ActionWords => {
	const known = (ACTION_WORDS as Partial<Record<string, ActionWords>>)[a];
	const own = a.replaceAll('_', ' ');
	return known ?? { verb: own, noun: own, takesObject: false };
};

/** How a sentence refers back to the record: the company does the action itself ("to quote"). */
const OBJECT: Readonly<Partial<Record<string, string>>> = {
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

const verbOf = (action: MissingAction, kind: GapKind): string =>
	actionWords(action)
		.verb.replace('{o}', OBJECT[kind] ?? '')
		.trim();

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
	kind: GapKind,
	count: 'one' | 'many' = 'many'
): string {
	if (blocks.length === 0) return 'blocks nothing';
	const nouns = blocks.map((a) => actionWords(a).noun);
	const object = count === 'many' ? 'them' : (OBJECT[kind] ?? 'them');
	const takesObject = kind !== 'company' && blocks.every((a) => actionWords(a).takesObject);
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
export function missingItems(kind: GapKind, gaps: readonly MissingGap[]): MissingItem[] {
	return gaps.map((g) => ({
		key: g.field,
		field: fieldWords(kind, g.field).name,
		reason: blocksText(g.blocks, kind, 'one'),
		blocking: g.blocks.length > 0
	}));
}
