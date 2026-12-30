/**
 * A sheet lands as its kinds (`workbook/workbook-route.ts`, `workbook/links.ts`, `workbook/workbook-land.ts`; conformance design 4.3): each
 * row goes to every kind of the sheet that takes it, as that kind's row; a row no kind takes is to fix here; what the
 * kinds answered of one row is one answer; the keys a dry run assumes are worked out per kind.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('#lib/features/imports/workbook/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	landRows: vi.fn()
}));
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { landedAnswer, landRows, type LandedRow } from '#lib/features/imports/workbook/api.ts';
import { takenValue } from '#lib/features/imports/import-taken-values.ts';
import { derivedId, landSheetChunk } from '#lib/features/imports/workbook/workbook-land.ts';
import { assumeKeys, noKeys, addKey } from '#lib/features/imports/workbook/links.ts';
import { mergeLanded, routeSheetRows } from '#lib/features/imports/workbook/workbook-route.ts';
import { WORKBOOK_SHEETS, type SheetRow } from '#lib/features/imports/workbook/workbook-sheets.ts';
import type { BulkImportBody } from '#lib/features/imports/types.ts';
import type { WorkbookRow } from '#lib/features/imports/workbook/workbook-kind.ts';
import { fake } from '../../../support/fake/vitest.ts';

const landed = (row: Partial<LandedRow>): LandedRow => fake(BulkLandedRow, row);

describe('routeSheetRows', () => {
	it('lands a Customers row as a customer then an account', () => {
		const row = {
			source_key: 'C1',
			name: 'Sharma Medicals',
			city: 'Indore',
			credit_limit: '50000',
			terms_days: '30'
		};
		const { legs, unrouted } = routeSheetRows(WORKBOOK_SHEETS.customers, [row]);
		expect(unrouted).toEqual([]);
		expect(legs.map((leg) => leg.route.kind)).toEqual(['customers', 'customer_accounts']);
		// the customer is the profile: no credit; the account is the key and the credit terms
		expect(legs[0]?.rows).toEqual([
			{ at: 0, row: { source_key: 'C1', name: 'Sharma Medicals', city: 'Indore' } }
		]);
		expect(legs[1]?.rows).toEqual([
			{ at: 0, row: { source_key: 'C1', credit_limit: '50000', terms_days: '30' } }
		]);
	});

	it('splits Open bills by party kind', () => {
		const bill = { entry: 'Bill', bill_date: '2025-02-14', open_amount: '10.00' };
		const rows = [
			{ source_key: 'O1', party_kind: 'Customer', party_key: 'C1', ...bill },
			{ source_key: 'O2', party_kind: ' supplier ', party_key: 'S1', ...bill },
			{ source_key: 'O3', party_kind: 'CUSTOMER', party_key: 'C2', ...bill }
		];
		const { legs, unrouted } = routeSheetRows(WORKBOOK_SHEETS.open_bills, rows);
		expect(unrouted).toEqual([]);
		expect(legs.map((leg) => [leg.route.kind, leg.rows.map((r) => r.at)])).toEqual([
			['opening_receivables', [0, 2]],
			['opening_payables', [1]]
		]);
		// the row drops its party kind: each kind's row has no such member
		expect(legs.flatMap((leg) => leg.rows).some((r) => 'party_kind' in r.row)).toBe(false);
		expect(legs[1]?.rows[0]?.row).toMatchObject({ source_key: 'O2', party_key: 'S1' });
	});

	it('a blank party kind is to fix locally', () => {
		const rows: SheetRow[] = [
			{ source_key: 'O1', party_key: 'C1' },
			{ source_key: 'O2', party_kind: 'Partner', party_key: 'C1' },
			{ source_key: 'O3', party_kind: 'Supplier', party_key: 'S1' }
		];
		const { legs, unrouted } = routeSheetRows(WORKBOOK_SHEETS.open_bills, rows);
		expect(unrouted).toEqual([
			{ at: 0, reason: { field: 'party_kind', code: 'required' } },
			{ at: 1, reason: { field: 'party_kind', code: 'invalid' } }
		]);
		// neither kind is sent them
		expect(legs.map((leg) => [leg.route.kind, leg.rows.map((r) => r.at)])).toEqual([
			['opening_payables', [2]]
		]);
	});

	it('a kind that takes no row is not a leg', () => {
		const { legs } = routeSheetRows(WORKBOOK_SHEETS.suppliers, []);
		expect(legs).toEqual([]);
	});
});

describe('mergeLanded', () => {
	it('keeps the worst state and joins reasons', () => {
		const customer = landed({
			index: 0,
			state: 'created',
			id: 'aaaaaaaa-0000-4000-8000-000000000000'
		});
		const account = landed({
			index: 0,
			state: 'to_fix',
			id: undefined,
			reasons: [{ code: 'waiting_for', field: 'source_key' }],
			notes: [],
			missing_fields: []
		});
		const merged = mergeLanded(customer, account);
		expect(merged.state).toBe('to_fix');
		expect(merged.reasons).toEqual([{ code: 'waiting_for', field: 'source_key' }]);
		// the first kind's record is the row's
		expect(merged.id).toBe(customer.id);
		const both = mergeLanded(
			landed({ state: 'to_fix', reasons: [{ code: 'required', field: 'name' }] }),
			landed({ state: 'to_fix', reasons: [{ code: 'invalid', field: 'credit_limit' }] })
		);
		expect(both.reasons?.map((r) => r.code)).toEqual(['required', 'invalid']);
	});

	it('ranks to fix over incomplete over created over already there', () => {
		const states = ['already_there', 'created', 'incomplete', 'to_fix'] as const;
		for (const [i, worse] of states.entries())
			for (const better of states.slice(0, i))
				expect(mergeLanded(landed({ state: better }), landed({ state: worse })).state).toBe(worse);
	});
});

describe('assume_keys are computed per kind', () => {
	it('an account names its customer, a receivable its account, a payable its supplier', () => {
		const passed = noKeys();
		addKey(passed, 'customers', 'C1');
		addKey(passed, 'customer_accounts', 'C1');
		addKey(passed, 'suppliers', 'S1');
		const key = (source_key: string, party_key?: string) => ({
			source_key,
			party_key: party_key ?? ''
		});
		// its customer (the parent), and its own key an earlier chunk took
		expect(
			assumeKeys('customer_accounts', [{ source_key: 'C1' }, { source_key: 'C2' }], passed)
		).toEqual({ customers: ['C1'], customer_accounts: ['C1'] });
		expect(assumeKeys('opening_receivables', [key('O1', 'C1')], passed)).toEqual({
			customer_accounts: ['C1']
		});
		expect(assumeKeys('opening_payables', [key('O2', 'S1'), key('O3', 'C1')], passed)).toEqual({
			suppliers: ['S1']
		});
		// the kind's own keys too: a repeat of a key an earlier chunk took
		expect(assumeKeys('customers', [{ source_key: 'C1' }], passed)).toEqual({ customers: ['C1'] });
		expect(assumeKeys('opening_payables', [key('O9', 'S9')], passed)).toBeUndefined();
	});
});

describe('landSheetChunk (the single-sheet wizard)', () => {
	beforeEach(() => {
		vi.mocked(landRows).mockReset();
	});

	const body = (rows: WorkbookRow[], extra: Partial<BulkImportBody<WorkbookRow>> = {}) => ({
		dry_run: false,
		import_id: '11111111-1111-4111-8111-111111111111',
		file_name: 'customers.xlsx',
		last_chunk: true,
		rows,
		...extra
	});
	const created = (rows: readonly unknown[]) =>
		rows.map((_, index) =>
			landed({ index, state: 'created', reasons: [], notes: [], missing_fields: [] })
		);

	it('sends each kind its rows in turn, under ids derived from the chunk: a resend repeats them', async () => {
		vi.mocked(landRows).mockImplementation((_path, b) => Promise.resolve(created(b.rows)));
		const rows = [{ source_key: 'C1', name: 'A', credit_limit: '10' }];
		const first = await landSheetChunk(WORKBOOK_SHEETS.customers, body(rows), 'cmd-1');
		const calls = vi.mocked(landRows).mock.calls.map(([path, b, cmd]) => [path, b.import_id, cmd]);
		expect(calls.map(([path]) => path)).toEqual([
			'/v1/crm/customers/bulk',
			'/v1/orders/customer-accounts/bulk'
		]);
		// the first kind keeps the chunk's ids; the other's are derived and differ
		expect(calls[0]).toEqual([
			'/v1/crm/customers/bulk',
			'11111111-1111-4111-8111-111111111111',
			'cmd-1'
		]);
		expect(calls[1]?.[1]).toBe(
			derivedId('11111111-1111-4111-8111-111111111111', 'customer_accounts')
		);
		expect(calls[1]?.[2]).toBe(derivedId('cmd-1', 'customer_accounts'));
		expect(calls[1]?.[1]).not.toBe(calls[0]?.[1]);
		expect(first).toHaveLength(1);
		expect(first[0]?.state).toBe('created');
		vi.mocked(landRows).mockClear();
		await landSheetChunk(WORKBOOK_SHEETS.customers, body(rows), 'cmd-1');
		expect(vi.mocked(landRows).mock.calls.map(([, b, cmd]) => [b.import_id, cmd])).toEqual(
			calls.map(([, id, cmd]) => [id, cmd])
		);
	});

	it('a dry run assumes the customers it just took, for their accounts; a commit assumes nothing', async () => {
		vi.mocked(landRows).mockImplementation((_path, b) => Promise.resolve(created(b.rows)));
		const rows = [{ source_key: 'C1', name: 'A' }];
		await landSheetChunk(WORKBOOK_SHEETS.customers, body(rows, { dry_run: true }), 'cmd-1');
		expect(vi.mocked(landRows).mock.calls.map(([, b]) => b.assume_keys)).toEqual([
			undefined,
			{ customers: ['C1'] }
		]);
		vi.mocked(landRows).mockClear();
		await landSheetChunk(WORKBOOK_SHEETS.customers, body(rows), 'cmd-2');
		expect(vi.mocked(landRows).mock.calls.every(([, b]) => b.assume_keys === undefined)).toBe(true);
	});

	it('answers a row an account holds back as to fix, with the customer still imported', async () => {
		vi.mocked(landRows).mockImplementation((path, b) =>
			Promise.resolve(
				b.rows.map((_, index) =>
					path.includes('customer-accounts')
						? landed({
								index,
								state: 'to_fix',
								reasons: [{ code: 'invalid', field: 'credit_limit' }]
							})
						: landed({ index, state: 'created' })
				)
			)
		);
		const [answer] = await landSheetChunk(
			WORKBOOK_SHEETS.customers,
			body([{ source_key: 'C1', name: 'A', credit_limit: 'x' }]),
			'cmd-1'
		);
		expect(answer?.state).toBe('to_fix');
		expect(answer?.reasons).toEqual([{ code: 'invalid', field: 'credit_limit' }]);
	});

	it("a request keeps the chunk's own last_chunk for every kind: the plan, not the chunk, ends an import", async () => {
		vi.mocked(landRows).mockImplementation((_path, b) => Promise.resolve(created(b.rows)));
		const bill = { entry: 'Bill', bill_date: '2025-02-14', open_amount: '1.00' };
		await landSheetChunk(
			WORKBOOK_SHEETS.open_bills,
			body(
				[
					{ source_key: 'O1', party_kind: 'Customer', party_key: 'C1', ...bill },
					{ source_key: 'O2', party_kind: 'Supplier', party_key: 'S1', ...bill }
				],
				{ last_chunk: false }
			),
			'cmd-1'
		);
		expect(
			vi.mocked(landRows).mock.calls.map(([path, b]) => [path, b.last_chunk, b.rows.length])
		).toEqual([
			['/v1/orders/opening-receivables/bulk', false, 1],
			['/v1/purchase/opening-payables/bulk', false, 1]
		]);
	});

	it('a commit request for one kind sends only that kind, under its own ids, ending its import when it is the last', async () => {
		vi.mocked(landRows).mockImplementation((_path, b) => Promise.resolve(created(b.rows)));
		const bill = { entry: 'Bill', bill_date: '2025-02-14', open_amount: '1.00' };
		const answers = await landSheetChunk(
			WORKBOOK_SHEETS.open_bills,
			body([{ source_key: 'O3', party_kind: 'Supplier', party_key: 'S1', ...bill }], {
				leg: 'opening_payables',
				last_chunk: true,
				dry_run: false
			}),
			'cmd-2'
		);
		expect(
			vi.mocked(landRows).mock.calls.map(([path, b, command]) => [path, b.last_chunk, command])
		).toEqual([['/v1/purchase/opening-payables/bulk', true, 'cmd-2']]);
		// the second kind of the sheet: its import id is derived, the same one the dry run used
		expect(vi.mocked(landRows).mock.calls[0]?.[1].import_id).toBe(
			derivedId('11111111-1111-4111-8111-111111111111', 'opening_payables')
		);
		expect(answers.map((a) => a.state)).toEqual(['created']);
	});

	// lane DR (BFF 5y): Go names the values a row takes; each kind is sent back its own
	it('names each value a row takes with the kind that took it, and sends each kind its own assume_taken', async () => {
		vi.mocked(landRows).mockImplementation((_path, b) =>
			Promise.resolve(
				b.rows.map((_, index) =>
					landed({
						index,
						source_key: (b.rows[index] as WorkbookRow | undefined)?.source_key ?? '',
						state: 'created',
						takes: ['INV-7']
					})
				)
			)
		);
		const bill = { entry: 'Bill', bill_date: '2025-02-14', open_amount: '1.00' };
		const answers = await landSheetChunk(
			WORKBOOK_SHEETS.open_bills,
			body(
				[
					{ source_key: 'OB1', party_kind: 'Customer', party_key: 'C1', ...bill },
					{ source_key: 'OB2', party_kind: 'Supplier', party_key: 'S1', ...bill }
				],
				{
					dry_run: true,
					taken: {
						[takenValue('opening_payables', 'INV-7')]: 'OB0',
						[takenValue('customers', '+919876500001')]: 'C0'
					}
				}
			),
			'cmd-1'
		);
		const sent = Object.fromEntries(
			vi.mocked(landRows).mock.calls.map(([path, b]) => [path, b.assume_taken])
		);
		expect(sent['/v1/orders/opening-receivables/bulk']).toBeUndefined();
		expect(sent['/v1/purchase/opening-payables/bulk']).toEqual({ 'INV-7': 'OB0' });
		// the same value two kinds took is two values
		expect(answers.map((a) => a.takes)).toEqual([
			[takenValue('opening_receivables', 'INV-7')],
			[takenValue('opening_payables', 'INV-7')]
		]);
		expect(landedAnswer(answers[1]!).takes).toEqual({
			key: 'OB2',
			values: [takenValue('opening_payables', 'INV-7')]
		});
	});

	it('a row two kinds answered takes what each took', async () => {
		vi.mocked(landRows).mockImplementation((path, b) =>
			Promise.resolve(
				b.rows.map((_, index) =>
					landed({
						index,
						state: 'created',
						...(path.includes('customers/bulk') ? { takes: ['+919876500001'] } : {})
					})
				)
			)
		);
		const [answer] = await landSheetChunk(
			WORKBOOK_SHEETS.customers,
			body([{ source_key: 'C1', name: 'A', credit_limit: '10' }], { dry_run: true }),
			'cmd-1'
		);
		expect(answer?.takes).toEqual([takenValue('customers', '+919876500001')]);
	});

	it('the keys a dry run assumes are each for the kind that holds them', async () => {
		vi.mocked(landRows).mockImplementation((_path, b) => Promise.resolve(created(b.rows)));
		const bill = { entry: 'Bill', bill_date: '2025-02-14', open_amount: '1.00' };
		await landSheetChunk(
			WORKBOOK_SHEETS.open_bills,
			body(
				[
					{ source_key: 'OB1', party_kind: 'Customer', party_key: 'C1', ...bill },
					{ source_key: 'OB1', party_kind: 'Supplier', party_key: 'S1', ...bill }
				],
				// an earlier chunk held the receivable OB1: the payable of the same key is another kind's
				{ dry_run: true, assume_keys: { opening_receivables: ['OB1'] } }
			),
			'cmd-1'
		);
		const sent = Object.fromEntries(
			vi.mocked(landRows).mock.calls.map(([path, b]) => [path, b.assume_keys])
		);
		expect(sent['/v1/orders/opening-receivables/bulk']).toEqual({ opening_receivables: ['OB1'] });
		expect(sent['/v1/purchase/opening-payables/bulk']).toBeUndefined();
	});

	it('a row no kind takes is to fix, and goes to neither', async () => {
		vi.mocked(landRows).mockImplementation((_path, b) => Promise.resolve(created(b.rows)));
		const answers = await landSheetChunk(
			WORKBOOK_SHEETS.open_bills,
			body([
				{ source_key: 'O1', party_key: 'C1' },
				{ source_key: 'O2', party_kind: 'Supplier', party_key: 'S1' }
			]),
			'cmd-1'
		);
		expect(answers.map((a) => [a.index, a.state])).toEqual([
			[0, 'to_fix'],
			[1, 'created']
		]);
		expect(answers[0]?.reasons).toEqual([{ code: 'required', field: 'party_kind' }]);
	});
});

describe('derivedId', () => {
	it('is a UUID the same seed and salt always give, and another salt another', () => {
		const a = derivedId('11111111-1111-4111-8111-111111111111', 'customer_accounts');
		expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
		expect(derivedId('11111111-1111-4111-8111-111111111111', 'customer_accounts')).toBe(a);
		expect(derivedId('11111111-1111-4111-8111-111111111111', 'customers')).not.toBe(a);
	});
});
