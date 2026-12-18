/**
 * Pure transforms for "Complete your data": Go's counts into the lines the Home card and the page draw. Go owns the
 * order of `fields` (blocking first, then the most records, then the kind, then the field), so a line list keeps it and
 * never sorts; the company's gaps come blocking first too. Every line opens the list its number counts.
 */
import type { ResolvedPathname } from '$app/types';
import type { AppKey } from '#lib/config/nav.ts';
import {
	companyHref,
	KIND_PLACE,
	type FillPlace
} from '#lib/components/feedback/missing-field-links.ts';
import { formatCount } from '#lib/utils/format.ts';
import { blocksText, fieldWords } from '#lib/components/feedback/missing-field-copy.ts';
import { inboxHref, listHref } from './links.ts';
import type { DataCompleteness, FieldGap, RecordKind, ToFixKind } from './schemas.ts';

export interface CompletenessLine {
	readonly key: string;
	/** "30 products have no HSN" */
	readonly text: string;
	/** "blocks quoting and invoicing them", "blocks nothing" */
	readonly blocks: string;
	readonly href: ResolvedPathname;
	/** The gap stops an action (the line is marked); a gap that blocks nothing is only shown, without alarm. */
	readonly blocking: boolean;
	/** Where the line leads (an app, or the company profile): a caller who may not open it gets it without a link. */
	readonly place: FillPlace;
}

const plural = (n: number, one: string, many: string) =>
	`${formatCount(n)} ${n === 1 ? one : many}`;
const has = (n: number) => (n === 1 ? 'has' : 'have');

/** Each kind's words (`links.ts` builds the list's address; `KIND_PLACE` names its app). */
const KIND_LIST: Readonly<Record<RecordKind, { one: string; many: string }>> = {
	product: { one: 'product', many: 'products' },
	// a batch field counts the PRODUCTS with such a batch (Go: `?missing=batch.<field>` on the products list)
	batch: { one: 'product', many: 'products' },
	supplier: { one: 'supplier', many: 'suppliers' },
	customer: { one: 'customer', many: 'customers' },
	// an opening bill still owed from the old books (lane OA, BFF 5ab)
	opening_receivable: { one: 'customer opening bill', many: 'customer opening bills' },
	opening_payable: { one: 'supplier opening bill', many: 'supplier opening bills' }
};

function fieldLine(g: FieldGap): CompletenessLine {
	const list = KIND_LIST[g.kind];
	const name = fieldWords(g.kind, g.field).name;
	const what = g.kind === 'batch' ? `a batch with no ${name}` : `no ${name}`;
	return {
		key: `${g.kind}.${g.field}`,
		text: `${plural(g.records, list.one, list.many)} ${has(g.records)} ${what}`,
		blocks: blocksText(g.blocks, g.kind),
		href: listHref(g.kind, g.field),
		blocking: g.blocks.length > 0,
		place: KIND_PLACE[g.kind]
	};
}

/** Every field some record misses, in Go's order. */
export function completenessLines(dto: DataCompleteness): CompletenessLine[] {
	return dto.fields.map(fieldLine);
}

/** The company profile's own gaps, blocking first (Go's order). */
export function companyLines(dto: DataCompleteness): CompletenessLine[] {
	return dto.company.missing.map((g) => ({
		key: `company.${g.field}`,
		text: `Your company has no ${fieldWords('company', g.field).name}`,
		blocks: blocksText(g.blocks, 'company'),
		href: companyHref(g.field),
		blocking: g.blocks.length > 0,
		place: 'company'
	}));
}

/** The words of each import kind and the app whose Import inbox holds its rows. */
const INBOX: Readonly<Record<ToFixKind, { one: string; many: string; app: AppKey }>> = {
	suppliers: { one: 'supplier', many: 'suppliers', app: 'purchase' },
	products: { one: 'product', many: 'products', app: 'stock' },
	batches: { one: 'batch', many: 'batches', app: 'stock' },
	customers: { one: 'customer', many: 'customers', app: 'payments' },
	customer_accounts: { one: 'customer account', many: 'customer accounts', app: 'payments' },
	opening_receivables: { one: 'customer bill', many: 'customer bills', app: 'payments' },
	opening_payables: { one: 'supplier bill', many: 'supplier bills', app: 'purchase' },
	leads: { one: 'lead', many: 'leads', app: 'leads' },
	lead_follow_ups: { one: 'follow-up', many: 'follow-ups', app: 'leads' }
};

/** The rows waiting in an Import inbox, most first (Go's order). */
export function toFixLines(dto: DataCompleteness): CompletenessLine[] {
	return dto.to_fix.map((r) => {
		const inbox = INBOX[r.kind];
		return {
			key: `inbox.${r.kind}`,
			text: `${plural(r.rows, inbox.one, inbox.many)} ${r.rows === 1 ? 'waits' : 'wait'} in the Import inbox`,
			blocks: 'not in your books until fixed',
			href: inboxHref(r.kind),
			blocking: true,
			place: inbox.app
		};
	});
}

/** The card's few lines: what stops work first (the company's, then the records'), then what is only shown. */
export function cardLines(dto: DataCompleteness, max: number): CompletenessLine[] {
	const all = [...companyLines(dto), ...completenessLines(dto)];
	return [...all.filter((l) => l.blocking), ...all.filter((l) => !l.blocking)].slice(0, max);
}

/** Nothing missing and nothing waiting in an inbox. */
export function isComplete(dto: DataCompleteness): boolean {
	return dto.fields.length === 0 && dto.company.missing.length === 0 && dto.to_fix.length === 0;
}
