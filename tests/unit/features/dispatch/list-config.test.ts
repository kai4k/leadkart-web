/**
 * The consignment notes list (W3 lists, row L11): every filter and sort is Go's, the view is Go's `status`, typed text
 * and people never reach the URL, and "Mark dispatched" is offered for many notes in the pending view only.
 */
import { BulkDispatchResponse } from '#lib/api/generated/openapi-zod.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
import { bulkDispatch, listConsignmentNotes } from '#lib/features/dispatch/api.ts';
import { DISPATCH_BULK_LIMIT, dispatchBulkActions } from '#lib/features/dispatch/bulk-actions.ts';
import { DISPATCH_LIST } from '#lib/features/dispatch/list-config.ts';
import { bulkDispatchSchema } from '#lib/features/dispatch/schemas.ts';
import {
	dispatchListParams,
	noteNoMatch,
	noteSearchParams
} from '#lib/features/dispatch/view-models.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const json = (body: unknown) =>
	new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});
const call = (f: ReturnType<typeof vi.fn>) => {
	const [url, init] = f.mock.calls[0] as [string, RequestInit];
	return { url: new URL(url, 'http://x'), init };
};

type Parameter = { name?: string; schema?: { allOf?: { enum?: string[] }[] } };
const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
	paths: Record<string, Record<string, { parameters: Parameter[]; 'x-list-key'?: string }>>;
};
const operation = doc.paths['/api/v1/dispatch/consignment-notes'].get;

describe("the config is Go's dispatch.consignment_notes list", () => {
	it('is registered under Go’s key and offers exactly Go’s sorts', () => {
		expect(DISPATCH_LIST.key).toBe(operation['x-list-key']);
		const offered = operation.parameters
			.find((p) => p.name === 'sort')
			?.schema?.allOf?.flatMap((s) => s.enum ?? []);
		const sort = typeof DISPATCH_LIST.sort === 'function' ? null : DISPATCH_LIST.sort;
		expect(sort?.options).toEqual([
			{ value: 'created:desc', label: 'Newest first' },
			{ value: 'dispatched:desc', label: 'Recently dispatched first' },
			{ value: 'expected_delivery:asc', label: 'Expected delivery (soonest first)' }
		]);
		expect(sort?.options.map((o) => o.value)).toEqual(offered);
	});

	it('every filter key is a parameter of Go’s list, and no person is in the URL', () => {
		const names = operation.parameters.map((p) => p.name);
		for (const key of Object.keys(DISPATCH_LIST.url)) expect(names).toContain(key);
		expect(Object.keys(DISPATCH_LIST.url)).not.toContain('owner');
		expect(Object.keys(DISPATCH_LIST.page ?? {})).toEqual(['owner', 'team']);
	});
});

describe('the list query', () => {
	it('the view is the status; filters, owners, search and sort go with it', () => {
		expect(
			dispatchListParams(
				'in-transit',
				{
					carrier: ['VRL Logistics', ' '],
					failure_reason: ['order_stock_expired'],
					created_from: '2026-12-01',
					dispatched_to: '2026-12-19'
				},
				{ owner: [U(1)], team: U(2) },
				'DKT-90',
				'dispatched:desc'
			)
		).toEqual({
			status: 'in_transit',
			carrier: ['VRL Logistics'],
			failure_reason: ['order_stock_expired'],
			created_from: '2026-12-01',
			dispatched_to: '2026-12-19',
			owner: [U(1)],
			team: U(2),
			docket: 'DKT-90',
			sort: 'dispatched:desc'
		});
		expect(dispatchListParams('all', {})).toEqual({});
	});

	it('typed text with a digit is a docket, else a customer, from three characters', () => {
		expect(noteSearchParams('  vx9 ')).toEqual({ docket: 'vx9' });
		expect(noteSearchParams('Gupta')).toEqual({ customer: 'Gupta' });
		expect(noteSearchParams('Gu')).toEqual({});
		expect(noteSearchParams('  ')).toEqual({});
	});

	it('an empty result says which field the typed text was searched in', () => {
		expect(noteNoMatch('vx9').description).toContain('docket numbers starting with “vx9”');
		expect(noteNoMatch(' Gupta ').description).toContain('customer names starting with “Gupta”');
		expect(noteNoMatch('Gu').description).toBe('Change the filters or the search to see more.');
		expect(noteNoMatch('').title).toBe('No consignment notes match');
	});

	it('the gateway sends repeated values and reads back the sort Go applied', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(json({ items: [], has_more: false, sort: 'expected_delivery:asc' }));
		vi.stubGlobal('fetch', f);
		const page = await listConsignmentNotes({
			carrier: ['A', 'B'],
			sort: 'expected_delivery:asc'
		});
		expect(call(f).url.searchParams.getAll('carrier')).toEqual(['A', 'B']);
		expect(page.meta?.sort).toBe('expected_delivery:asc');
		vi.unstubAllGlobals();
	});
});

describe('bulk mark dispatched', () => {
	it('bulk dispatch offered only in the pending view, to a person who may manage notes', () => {
		const open = vi.fn();
		const [action] = dispatchBulkActions({ manage: true, view: 'pending' }, open);
		expect(action!.label).toBe('Mark dispatched');
		void action!.onClick!();
		expect(open).toHaveBeenCalledOnce();
		expect(dispatchBulkActions({ manage: false, view: 'pending' }, open)).toEqual([]);
		for (const view of ['all', 'dispatch-failed', 'dispatched', 'in-transit'] as const)
			expect(dispatchBulkActions({ manage: true, view }, open)).toEqual([]);
		expect(DISPATCH_BULK_LIMIT).toBe(100);
	});

	it('every ticked note needs its own docket', () => {
		const schema = bulkDispatchSchema;
		const refused = schema.safeParse({ [U(1)]: 'DKT-1', [U(2)]: '  ' });
		expect(refused.success).toBe(false);
		expect(refused.error?.issues.map((i) => i.path)).toEqual([[U(2)]]);
		expect(schema.parse({ [U(1)]: ' DKT-1 ', [U(2)]: 'DKT-2' })).toEqual({
			[U(1)]: 'DKT-1',
			[U(2)]: 'DKT-2'
		});
	});

	it('POSTs one docket per note with its command id', async () => {
		const f = vi
			.fn()
			.mockResolvedValue(json(fake(BulkDispatchResponse, { dispatched: 1, skipped: [] })));
		vi.stubGlobal('fetch', f);
		await bulkDispatch([{ consignment_note_id: U(1), docket_number: 'DKT-1' }], 'cmd-1');
		expect(call(f).url.pathname).toBe('/api/v1/dispatch/consignment-notes/dispatches');
		expect(JSON.parse(String(call(f).init.body))).toEqual({
			consignment_notes: [{ consignment_note_id: U(1), docket_number: 'DKT-1' }]
		});
		expect(new Headers(call(f).init.headers).get('X-Command-Id')).toBe('cmd-1');
		vi.unstubAllGlobals();
	});
});
