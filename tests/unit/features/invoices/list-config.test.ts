/**
 * The invoices list (W3 lists, row L12): every filter and sort is Go's `orders.invoices` list's own, the bar has no
 * field Go does not take, and no person is in the URL (Go's `URLValues` for it hold no member filter and no page key).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { INVOICE_FILTER_FIELDS, INVOICES_LIST } from '#lib/features/invoices/list-config.ts';
import { INVOICE_SORT } from '#lib/features/invoices/invoice-filters.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

type Parameter = { name?: string; schema?: { allOf?: { enum?: string[] }[] } };
const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
	paths: Record<string, Record<string, { parameters: Parameter[]; 'x-list-key'?: string }>>;
};
const operation = doc.paths['/api/v1/orders/invoices']!.get!;

describe("the config is Go's orders.invoices list", () => {
	it('is registered under Go’s key and offers exactly Go’s sorts, newest first', () => {
		expect(INVOICES_LIST.key).toBe(operation['x-list-key']);
		const offered = operation.parameters
			.find((p) => p.name === 'sort')
			?.schema?.allOf?.flatMap((s) => s.enum ?? []);
		const sort = typeof INVOICES_LIST.sort === 'function' ? null : INVOICES_LIST.sort;
		expect(sort).toBe(INVOICE_SORT);
		expect(sort?.options.map((o) => o.value)).toEqual(offered);
		expect(sort?.options.map((o) => o.value)).toEqual(['issued_at:desc', 'issued_at:asc']);
	});

	it('every URL key is a parameter of Go’s list, and no person and no page filter is among them', () => {
		const names = operation.parameters
			.map((p) => p.name)
			.filter((name): name is string => Boolean(name));
		expect(Object.keys(INVOICES_LIST.url).sort()).toEqual(['issued_from', 'issued_to', 'status']);
		for (const key of Object.keys(INVOICES_LIST.url)) expect(names).toContain(key);
		// Go also takes customer_lead_id, but a lead id is page state: it is no URL key and no field
		expect(names).toContain('customer_lead_id');
		expect(Object.keys(INVOICES_LIST.url)).not.toContain('customer_lead_id');
		expect(INVOICE_FILTER_FIELDS.map((f) => f.key)).not.toContain('customer_lead_id');
		// Go's list takes no owner, no team and no page: invoices are not a paged view
		expect(INVOICES_LIST.page).toBeUndefined();
		expect(names).not.toContain('owner');
		expect(names).not.toContain('member_id');
	});
});

describe('the filter bar', () => {
	it('is Go’s status, one at a time, and the issued day range', () => {
		expect(INVOICE_FILTER_FIELDS.map((f) => f.key)).toEqual(['status', 'issued']);
		const status = INVOICE_FILTER_FIELDS[0]!;
		expect(status.type).toBe('select');
		expect(status.options?.map((o) => o.value)).toEqual(['open', 'overdue', 'paid', 'cancelled']);
		const issued = INVOICE_FILTER_FIELDS[1]!;
		expect(issued.type).toBe('date-range');
		expect(issued.presets).toBe(DAY_PRESETS);
	});

	it('accepts a listed status and a real day, and refuses anything else', () => {
		expect(INVOICES_LIST.accept.status!('overdue')).toBe(true);
		expect(INVOICES_LIST.accept.status!('bogus')).toBe(false);
		expect(INVOICES_LIST.accept.issued_from!('2026-12-01')).toBe(true);
		expect(INVOICES_LIST.accept.issued_from!('2026-02-30')).toBe(false);
		expect(INVOICES_LIST.accept.issued_to!('notadate')).toBe(false);
	});

	it('a saved view keeps Go’s three keys and nothing else (Go refuses the whole save for another)', () => {
		expect(INVOICES_LIST.saved).toEqual({
			url: ['status', 'issued_from', 'issued_to']
		});
	});
});
