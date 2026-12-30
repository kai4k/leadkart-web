/**
 * A whole workbook's run (`book/book-run.svelte.ts`), as the CLI lands one (`cmd/import-workbook/run/run.go`): every
 * sheet's dry run first, in link order, in chunks of at most 500 rows, each assuming the parent keys earlier sheets'
 * dry runs passed and its own keys earlier chunks passed; then the commits, with the same chunks and import ids. Each
 * chunk keeps its command id until it is answered, so a retry after a dropped connection never posts twice. A sheet
 * that fails stops the sheets that depend on it, and says why; the others go on.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
// Done's links are checked by where they go: Kit's resolve, filled
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
import { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
import { ConflictError, NetworkError, SchemaError } from '#lib/api/api-errors.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import type { BookSheet } from '#lib/features/imports/book/book.ts';
import {
	createBookLanding,
	createBookRun as createRun,
	type LandChunk
} from '#lib/features/imports/book/book-run.svelte.ts';
import { bookResult, doneLinks, runSheets } from '#lib/features/imports/book/view-models.ts';
import type { BulkImportBody } from '#lib/features/imports/types.ts';
import type { WorkbookRow } from '#lib/features/imports/workbook/workbook-kind.ts';
import type {
	WorkbookKindKey,
	WorkbookSheetKey
} from '#lib/features/imports/workbook/workbook-sheets.ts';
import { fake } from '../../../support/fake/vitest.ts';

/** The run over its landing (dry runs direct, commits one mutation), as the page makes them. */
const createBookRun = (sheets: readonly BookSheet[], fileName: string, land: LandChunk) =>
	createRun(sheets, fileName, createBookLanding(land));

beforeEach(() => {
	h.qc = new QueryClient();
});

const NAMES: Record<WorkbookSheetKey, string> = {
	suppliers: 'Suppliers',
	products: 'Products',
	batches: 'Batches',
	customers: 'Customers',
	open_bills: 'Open bills',
	leads: 'Leads',
	lead_follow_ups: 'Follow-ups'
};

function sheetOf(
	key: WorkbookSheetKey,
	rows: WorkbookRow[],
	extra: Partial<BookSheet> = {}
): BookSheet {
	return {
		key,
		name: NAMES[key],
		headers: ['Source key'],
		rows: rows.map((row, i) => ({ number: i + 2, cells: {}, row, warnings: [] })),
		warnings: [],
		forbidden: [],
		denied: false,
		...extra
	};
}

type Call = { key: WorkbookKindKey; body: BulkImportBody<WorkbookRow>; commandId: string };

/**
 * Go: every row created, unless `toFix` names its key; a call `fail` answers rejects with what it gives. `takes` names the
 * unique values a row takes: one an earlier row of the request took, or the request carries (`assume_taken`), is to fix.
 */
function goLanding(
	opts: {
		toFix?: string[];
		fail?: (call: Call) => Error | undefined;
		takes?: Record<string, string[]>;
	} = {}
) {
	const calls: Call[] = [];
	const land = vi.fn<LandChunk>((key, body, commandId) => {
		const call = { key, body, commandId };
		calls.push(call);
		const error = opts.fail?.(call);
		if (error) return Promise.reject(error);
		const took = new Set(Object.keys(body.assume_taken ?? {}));
		return Promise.resolve(
			body.rows.map((row, index) => {
				const values = opts.takes?.[row.source_key ?? ''] ?? [];
				const clash = values.some((v) => took.has(v));
				values.forEach((v) => took.add(v));
				return fake(BulkLandedRow, {
					index,
					source_key: row.source_key ?? '',
					...(clash
						? { state: 'to_fix', reasons: [{ code: 'clashes_with', field: 'gstin' }] }
						: {
								state: opts.toFix?.includes(row.source_key ?? '') ? 'to_fix' : 'created',
								...(values.length > 0 ? { takes: values } : {})
							})
				});
			})
		);
	});
	return { land, calls };
}

const keys = (n: number, prefix: string) =>
	Array.from({ length: n }, (_, i) => ({
		source_key: `${prefix}${i + 1}`,
		name: `${prefix} ${i + 1}`
	}));

const summary = (calls: Call[]) =>
	calls.map(
		(c) =>
			`${c.key}:${c.body.dry_run ? 'dry' : 'commit'}:${c.body.rows.length}${c.body.last_chunk ? ':last' : ''}`
	);

describe('createBookRun', () => {
	it('dry-runs every sheet in link order, then commits them with the same chunks and imports', async () => {
		const { land, calls } = goLanding();
		const run = createBookRun(
			[
				sheetOf('suppliers', keys(1100, 'S')),
				sheetOf('products', [{ source_key: 'P1', name: 'Paracetamol', manufacturer_key: 'S1' }]),
				sheetOf('customers', keys(2, 'C'))
			],
			'company.xlsx',
			land
		);
		await run.start();

		// a Customers sheet lands as a customer, then its account: one import and one request per kind
		expect(summary(calls)).toEqual([
			'suppliers:dry:500',
			'suppliers:dry:500',
			'suppliers:dry:100:last',
			'products:dry:1:last',
			'customers:dry:2:last',
			'customer_accounts:dry:2:last',
			'suppliers:commit:500',
			'suppliers:commit:500',
			'suppliers:commit:100:last',
			'products:commit:1:last',
			'customers:commit:2:last',
			'customer_accounts:commit:2:last'
		]);
		const imports = (key: WorkbookKindKey) =>
			new Set(calls.filter((c) => c.key === key).map((c) => c.body.import_id));
		expect(imports('suppliers').size).toBe(1);
		expect(imports('products')).not.toEqual(imports('suppliers'));
		expect(imports('customer_accounts')).not.toEqual(imports('customers'));
		expect(imports('customers').size).toBe(1);
		expect(new Set(calls.map((c) => c.commandId)).size).toBe(calls.length);
		expect(calls.every((c) => c.body.file_name === 'company.xlsx')).toBe(true);
		// a commit never assumes: what it names has landed
		expect(calls.filter((c) => !c.body.dry_run).some((c) => c.body.assume_keys)).toBe(false);
		expect(run.state).toBe('done');
		expect(run.sheets.map((s) => [s.key, s.state, s.counts.created])).toEqual([
			['suppliers', 'done', 1100],
			['products', 'done', 1],
			['customers', 'done', 2]
		]);
		expect(run.progress).toEqual({ done: 12, of: 12 });
	});

	it("a dry run's failure goes to the session guard, as a commit's does through its mutation", async () => {
		const offline = new NetworkError(new TypeError('x'));
		const { land } = goLanding({ fail: (c) => (c.body.dry_run ? offline : undefined) });
		const sessionError = vi.fn(() => false);
		const run = createRun(
			[sheetOf('suppliers', keys(1, 'S'))],
			'company.xlsx',
			createBookLanding(land, sessionError)
		);
		await run.start();
		expect(sessionError).toHaveBeenCalledWith(offline);
		expect(run.state).toBe('offline');
	});

	it('a dry run writes nothing, so it calls the gateway directly; only a commit is a mutation', async () => {
		const { land, calls } = goLanding();
		const build = vi.spyOn(h.qc.getMutationCache(), 'build');
		const run = createBookRun(
			[sheetOf('suppliers', keys(600, 'S')), sheetOf('customers', keys(2, 'C'))],
			'company.xlsx',
			land
		);
		await run.start();

		expect(summary(calls)).toEqual([
			'suppliers:dry:500',
			'suppliers:dry:100:last',
			'customers:dry:2:last',
			'customer_accounts:dry:2:last',
			'suppliers:commit:500',
			'suppliers:commit:100:last',
			'customers:commit:2:last',
			'customer_accounts:commit:2:last'
		]);
		expect(build).toHaveBeenCalledTimes(4);
	});

	it('a dry run assumes the parents earlier sheets passed, and its own keys earlier chunks passed', async () => {
		const { land, calls } = goLanding({ toFix: ['S2'] });
		const suppliers = [...keys(500, 'S'), { source_key: 'S1', name: 'again' }];
		const run = createBookRun(
			[
				sheetOf('suppliers', suppliers),
				sheetOf('batches', [
					{ source_key: 'B1', batch_number: 'X', product_key: 'P9', manufacturer_key: 'S1' },
					{ source_key: 'B2', batch_number: 'Y', manufacturer_key: 'S2' }
				]),
				sheetOf('open_bills', [
					{ source_key: 'OB1', party_kind: 'supplier', party_key: 'S3' },
					{ source_key: 'OB2', party_kind: 'Customer', party_key: 'S3' }
				])
			],
			'company.xlsx',
			land
		);
		await run.start();
		const dry = calls.filter((c) => c.body.dry_run);
		expect(dry.map((c) => c.body.assume_keys)).toEqual([
			undefined,
			// the repeat of S1 in the next chunk: S1 passed the first
			{ suppliers: ['S1'] },
			// S2 is to fix (not passed); P9 is no sheet's
			{ suppliers: ['S1'] },
			// a customer's bill names a customer account (none landed), a supplier's bill names a supplier
			undefined,
			{ suppliers: ['S3'] }
		]);
	});

	// lane DR (BFF 5y), as the CLI's `run/taken.go`: a dry run lands nothing, so a later chunk is told what earlier ones took
	it('a dry-run chunk whose row takes a value an earlier chunk took goes again carrying it; the commit carries it too', async () => {
		const { land, calls } = goLanding({ takes: { S1: ['GSTIN-1'], S550: ['GSTIN-1'] } });
		const run = createBookRun([sheetOf('suppliers', keys(600, 'S'))], 'company.xlsx', land);
		await run.start();
		expect(calls.map((c) => [c.body.dry_run, c.body.rows.length, c.body.assume_taken])).toEqual([
			[true, 500, undefined],
			[true, 100, undefined],
			// the same chunk again, under a new command id: its second answer stands
			[true, 100, { 'GSTIN-1': 'S1' }],
			[false, 500, undefined],
			// the commit carries what its rows would take that the earlier commits took
			[false, 100, { 'GSTIN-1': 'S1' }]
		]);
		expect(new Set(calls.map((c) => c.commandId)).size).toBe(5);
		expect(calls[2]!.body.import_id).toBe(calls[1]!.body.import_id);
		const [suppliers] = run.sheets;
		expect(suppliers!.counts).toMatchObject({ created: 599, toFix: 1 });
		expect(suppliers!.outcomes[549]?.reasons).toEqual([{ code: 'clashes_with', field: 'gstin' }]);
		expect(run.progress).toEqual({ done: 4, of: 4 });
	});

	it('a chunk is cut so every value its rows could send back fits beside them: the rest start the next chunk', async () => {
		const takes = Object.fromEntries(
			Array.from({ length: 500 }, (_, i) => [`S${i + 1}`, [`G${i}`, `H${i}`]])
		);
		const { land, calls } = goLanding({ takes });
		const run = createBookRun([sheetOf('suppliers', keys(500, 'S'))], 'company.xlsx', land);
		await run.start();
		// two values a row: 250 rows carry 500
		expect(summary(calls)).toEqual([
			'suppliers:dry:500:last',
			'suppliers:dry:250',
			'suppliers:dry:250:last',
			'suppliers:commit:250',
			'suppliers:commit:250:last'
		]);
		expect(run.sheets[0]!.counts.created).toBe(500);
	});

	// review N-1 (the M-2 bound): a value goes back with the key of the earlier row that took it, so the chunk sent again
	// is cut by that key's length, never by its own rows' short keys
	it('a chunk sent again is cut by the longest key an earlier chunk took a value with', async () => {
		const long = `S1${'x'.repeat(12_000)}`;
		const rows = keys(600, 'S').map((row, i) => (i === 0 ? { ...row, source_key: long } : row));
		const takes: Record<string, string[]> = { [long]: ['G-1'] };
		for (let i = 501; i <= 600; i++) takes[`S${i}`] = [`V${i}`];
		takes.S550 = ['V550', 'G-1'];
		const { land, calls } = goLanding({ takes });
		const run = createBookRun([sheetOf('suppliers', rows)], 'company.xlsx', land);
		await run.start();
		const dry = calls.filter((c) => c.body.dry_run);
		// the second chunk's 101 values, each costed with the 12 kB key, are past the body limit: it goes again cut
		const again = dry.find((c) => c.body.assume_taken);
		expect(again?.body.assume_taken).toEqual({ 'G-1': long });
		expect(again!.body.rows.length).toBeLessThan(100);
		// the rest start the next chunk: every row is dry-run once its chunk stands
		expect(run.sheets[0]!.counts).toMatchObject({ created: 599, toFix: 1 });
	});

	it('a sheet that fails stops the sheets that depend on it, and says why; the others go on', async () => {
		const { land, calls } = goLanding({
			fail: (c) => (c.key === 'suppliers' ? new ConflictError() : undefined)
		});
		const run = createBookRun(
			[
				sheetOf('suppliers', keys(2, 'S')),
				sheetOf('products', [{ source_key: 'P1', manufacturer_key: 'S1' }]),
				sheetOf('batches', [{ source_key: 'B1', product_key: 'P9', manufacturer_key: 'S2' }]),
				sheetOf('customers', keys(2, 'C')),
				sheetOf('open_bills', [
					{ source_key: 'O1', party_kind: 'Customer', party_key: 'C1' },
					{ source_key: 'O2', party_kind: 'Supplier', party_key: 'S1' }
				])
			],
			'company.xlsx',
			land
		);
		await run.start();
		expect(summary(calls)).toEqual([
			'suppliers:dry:2:last',
			'customers:dry:2:last',
			'customer_accounts:dry:2:last',
			// a customer's bill names its account, not a supplier: it goes on; the supplier's bill (a payable) is the one stopped
			'opening_receivables:dry:1:last',
			'customers:commit:2:last',
			'customer_accounts:commit:2:last',
			'opening_receivables:commit:1:last'
		]);
		expect(run.sheets.map((s) => [s.key, s.state, s.stoppedBy])).toEqual([
			['suppliers', 'failed', undefined],
			['products', 'stopped', 'Suppliers'],
			// batches link suppliers too: the failure is named
			['batches', 'stopped', 'Suppliers'],
			['customers', 'done', undefined],
			['open_bills', 'done', undefined]
		]);
		const bills = run.sheets[4]!;
		expect(bills.outcomes.map((o) => [o?.source_key, o?.state])).toEqual([
			['O1', 'created'],
			['O2', 'to_fix']
		]);
		// the supplier bill waits for a supplier that was not imported: to fix here, never held in the inbox
		expect(bills.outcomes[1]?.reasons).toEqual([{ code: 'waiting_for', field: 'party_key' }]);
		expect(bills.held).toEqual([]);
		expect(run.sheets[0]!.failure).toBeInstanceOf(ConflictError);
		expect(run.state).toBe('done');
	});

	it('rows of a kind the person may not import are to fix here, never sent; the kinds they may import land', async () => {
		const { land, calls } = goLanding();
		const run = createBookRun(
			[
				sheetOf(
					'open_bills',
					[
						{ source_key: 'O1', party_kind: 'Customer', party_key: 'C1' },
						{ source_key: 'O2', party_kind: 'Supplier', party_key: 'S1' }
					],
					{ forbidden: ['opening_payables'] }
				)
			],
			'company.xlsx',
			land
		);
		await run.start();
		expect(summary(calls)).toEqual([
			'opening_receivables:dry:1:last',
			'opening_receivables:commit:1:last'
		]);
		const [bills] = run.sheets;
		expect(bills!.outcomes.map((o) => [o?.source_key, o?.state])).toEqual([
			['O1', 'created'],
			['O2', 'to_fix']
		]);
		expect(bills!.outcomes[1]?.reasons).toEqual([{ code: 'not_permitted', field: '' }]);
		// nothing was sent for it: it is not in the inbox
		expect(bills!.held).toEqual([]);
	});

	it('after a commit that held rows the inbox lists and Complete your data are read every second for ten', async () => {
		const { land } = goLanding({ toFix: ['S2'] });
		const run = createBookRun([sheetOf('suppliers', keys(2, 'S'))], 'company.xlsx', land);
		vi.useFakeTimers();
		try {
			const spy = vi.spyOn(h.qc, 'invalidateQueries');
			await run.start();
			expect(run.sheets[0]!.held).toEqual(['suppliers']);
			spy.mockClear();
			await vi.advanceTimersByTimeAsync(10_000);
			const roots = spy.mock.calls.map(([filters]) => filters?.queryKey);
			expect(roots.filter((key) => key === queryRoots.imports)).toHaveLength(10);
			expect(roots.filter((key) => key === queryRoots.completeness)).toHaveLength(10);
		} finally {
			vi.useRealTimers();
		}
	});

	it('a sheet whose rows name no key of the failed sheet goes on', async () => {
		const { land, calls } = goLanding({
			fail: (c) => (c.key === 'suppliers' ? new ConflictError() : undefined)
		});
		const run = createBookRun(
			[
				sheetOf('suppliers', keys(1, 'S')),
				sheetOf('products', [{ source_key: 'P1', name: 'Paracetamol' }]),
				sheetOf('customers', keys(1, 'C')),
				sheetOf('open_bills', [{ source_key: 'O1', party_kind: 'Customer', party_key: 'C1' }])
			],
			'company.xlsx',
			land
		);
		await run.start();
		expect(run.sheets.map((s) => s.state)).toEqual(['failed', 'done', 'done', 'done']);
		expect(summary(calls)).toContain('opening_receivables:commit:1:last');
	});

	it('an Open bills sheet is two imports: customer rows to Orders, supplier rows to Purchase, a blank party kind held here', async () => {
		const { land, calls } = goLanding();
		const run = createBookRun(
			[
				sheetOf('open_bills', [
					{ source_key: 'O1', party_kind: 'Customer', party_key: 'C1' },
					{ source_key: 'O2', party_kind: 'Supplier', party_key: 'S1' },
					{ source_key: 'O3', party_key: 'S1' },
					{ source_key: 'O4', party_kind: 'Customer', party_key: 'C2' }
				])
			],
			'company.xlsx',
			land
		);
		await run.start();
		expect(summary(calls)).toEqual([
			'opening_receivables:dry:2:last',
			'opening_payables:dry:1:last',
			'opening_receivables:commit:2:last',
			'opening_payables:commit:1:last'
		]);
		const imports = new Set(calls.map((c) => c.body.import_id));
		expect(imports.size).toBe(2);
		// the party kind is the router's: neither kind's row carries it
		expect(calls.some((c) => c.body.rows.some((row) => 'party_kind' in row))).toBe(false);
		const [bills] = run.sheets;
		expect(bills?.state).toBe('done');
		expect(bills?.counts).toEqual({ created: 3, incomplete: 0, alreadyThere: 0, toFix: 1 });
		expect(bills?.outcomes[2]).toMatchObject({
			state: 'to_fix',
			reasons: [{ code: 'required', field: 'party_kind' }]
		});
		// the row held here is not in an inbox: no link to one
		expect(doneLinks(run.sheets)).toEqual([]);
	});

	it('a Customers row answers once: the worst of its customer and its account, with both reasons', async () => {
		const { land } = goLanding({ toFix: ['C2'] });
		const run = createBookRun(
			[sheetOf('customers', [{ source_key: 'C1' }, { source_key: 'C2' }])],
			'company.xlsx',
			land
		);
		await run.start();
		const [customers] = run.sheets;
		expect(customers?.counts).toEqual({ created: 1, incomplete: 0, alreadyThere: 0, toFix: 1 });
		expect(customers?.outcomes.map((o) => o?.state)).toEqual(['created', 'to_fix']);
		expect(customers?.held).toEqual(['customers', 'customer_accounts']);
		expect(doneLinks(run.sheets)).toEqual([
			{ href: '/payments/import-inbox', label: 'Open the Payments Import inbox' }
		]);
	});

	it("a sheet whose commit fails stops its dependents' commits", async () => {
		const { land, calls } = goLanding({
			fail: (c) => (c.key === 'products' && !c.body.dry_run ? new ConflictError() : undefined)
		});
		const run = createBookRun(
			[
				sheetOf('products', keys(1, 'P')),
				sheetOf('batches', [{ source_key: 'B1', product_key: 'P1', batch_number: 'X' }])
			],
			'company.xlsx',
			land
		);
		await run.start();
		expect(summary(calls)).toEqual([
			'products:dry:1:last',
			'batches:dry:1:last',
			'products:commit:1:last'
		]);
		expect(run.sheets.map((s) => [s.state, s.stoppedBy])).toEqual([
			['failed', undefined],
			['stopped', 'Products']
		]);
		// the dry run's answers are not what landed
		expect(run.sheets[1]!.outcomes).toEqual([undefined]);
	});

	it('a sheet whose dry run fails part-way lands nothing: no counts, outcomes, inbox links or result states', async () => {
		const { land, calls } = goLanding({
			toFix: ['S1'],
			fail: (c) => (c.body.dry_run && c.body.last_chunk ? new ConflictError() : undefined)
		});
		const run = createBookRun([sheetOf('suppliers', keys(600, 'S'))], 'company.xlsx', land);
		await run.start();
		expect(summary(calls)).toEqual(['suppliers:dry:500', 'suppliers:dry:100:last']);
		const [suppliers] = run.sheets;
		expect(suppliers?.state).toBe('failed');
		expect(suppliers?.counts).toEqual({ created: 0, incomplete: 0, alreadyThere: 0, toFix: 0 });
		expect(suppliers?.outcomes.every((o) => o === undefined)).toBe(true);
		expect(doneLinks(run.sheets)).toEqual([]);
		const [result] = bookResult('company.xlsx', run.sheets, () => 'refused');
		const states = result?.rows.slice(2).map((row) => row.at(-6));
		const warnings = result?.rows.slice(2).map((row) => row.at(-2));
		expect(new Set(states)).toEqual(new Set(['']));
		expect(new Set(warnings)).toEqual(new Set(['sheet failed: refused']));
	});

	it('a sheet whose commit fails part-way keeps what its earlier commit chunks landed', async () => {
		const { land, calls } = goLanding({
			toFix: ['S1'],
			fail: (c) => (!c.body.dry_run && c.body.last_chunk ? new ConflictError() : undefined)
		});
		const run = createBookRun([sheetOf('suppliers', keys(600, 'S'))], 'company.xlsx', land);
		await run.start();
		expect(summary(calls).slice(2)).toEqual(['suppliers:commit:500', 'suppliers:commit:100:last']);
		const [suppliers] = run.sheets;
		expect(suppliers?.state).toBe('failed');
		expect(suppliers?.counts).toEqual({ created: 499, incomplete: 0, alreadyThere: 0, toFix: 1 });
		expect(suppliers?.outcomes.slice(0, 500).every((o) => o !== undefined)).toBe(true);
		expect(suppliers?.outcomes.slice(500).every((o) => o === undefined)).toBe(true);
		expect(doneLinks(run.sheets)).toEqual([
			{ href: '/purchase/import-inbox', label: 'Open the Purchase Import inbox' }
		]);
		const [result] = bookResult('company.xlsx', run.sheets, () => 'refused');
		const states = result?.rows.slice(2).map((row) => row.at(-6));
		expect(states?.slice(0, 2)).toEqual(['to fix', 'created']);
		expect(new Set(states?.slice(500))).toEqual(new Set(['']));
	});

	it('a row whose customer landed and whose account failed is not Created: it is to fix, never counted done, never sent again', async () => {
		const { land, calls } = goLanding({
			fail: (c) =>
				c.key === 'customer_accounts' && !c.body.dry_run ? new ConflictError() : undefined
		});
		const run = createBookRun(
			[sheetOf('customers', [{ source_key: 'C1' }, { source_key: 'C2' }])],
			'company.xlsx',
			land
		);
		await run.start();
		const [customers] = run.sheets;
		expect(customers?.state).toBe('failed');
		expect(customers?.counts).toEqual({ created: 0, incomplete: 0, alreadyThere: 0, toFix: 2 });
		expect(customers?.outcomes.map((o) => o?.state)).toEqual(['to_fix', 'to_fix']);
		// the unanswered part is flagged, not resent: each kind's commit went out once (Go refuses a repeated key)
		expect(summary(calls).filter((c) => c.includes(':commit'))).toEqual([
			'customers:commit:2:last',
			'customer_accounts:commit:2:last'
		]);
	});

	// Go answered, but not in the contract: the same request and id would replay the same answer, so it is no lost
	// connection and nothing retries it; the sheet fails, says so, and stops only the sheets that name its keys
	it('an answer that is not the contract fails its sheet, not the connection: no retry replays it', async () => {
		const broken = new SchemaError('/api/v1/purchase/suppliers/bulk', []);
		const { land, calls } = goLanding({
			fail: (c) =>
				!c.body.dry_run && c.key === 'suppliers' && c.body.last_chunk ? broken : undefined
		});
		const run = createBookRun(
			[
				sheetOf('suppliers', keys(600, 'S')),
				sheetOf('products', [{ source_key: 'P1', name: 'Paracetamol', manufacturer_key: 'S1' }]),
				sheetOf('customers', keys(2, 'C'))
			],
			'company.xlsx',
			land
		);
		await run.start();

		expect(run.state).toBe('done');
		const [suppliers, products, customers] = run.sheets;
		expect(suppliers?.state).toBe('failed');
		expect(suppliers?.failure).toBe(broken);
		expect(suppliers?.counts.created).toBe(500);
		expect(products?.state).toBe('stopped');
		expect(customers?.state).toBe('done');
		const [status] = runSheets(run.sheets, () => 'described').map((row) => row.status);
		expect(status).toBe(
			"Failed: LeadKart's answer could not be read, and trying again would get the same answer. The rows before it were " +
				'imported: import the workbook again to go on (they show as already there).'
		);
		const sentBefore = calls.length;
		await run.retry();
		expect(calls).toHaveLength(sentBefore);
	});

	it('a dropped connection waits for a retry, which sends the same chunk with the same command id', async () => {
		let drop = true;
		const { land, calls } = goLanding({
			fail: (c) => {
				if (c.body.dry_run || !drop) return undefined;
				drop = false;
				return new NetworkError('dropped');
			}
		});
		const run = createBookRun([sheetOf('suppliers', keys(600, 'S'))], 'company.xlsx', land);
		await run.start();
		expect(run.state).toBe('offline');
		expect(run.failure).toBeInstanceOf(NetworkError);
		expect(summary(calls)).toEqual([
			'suppliers:dry:500',
			'suppliers:dry:100:last',
			'suppliers:commit:500'
		]);

		await run.retry();
		expect(summary(calls).slice(3)).toEqual(['suppliers:commit:500', 'suppliers:commit:100:last']);
		expect(calls[3]!.commandId).toBe(calls[2]!.commandId);
		expect(calls[3]!.body).toEqual(calls[2]!.body);
		expect(calls[4]!.commandId).not.toBe(calls[3]!.commandId);
		expect(run.state).toBe('done');
		expect(run.sheets[0]!.counts.created).toBe(600);
	});

	it('sends no sheet that is refused, denied or empty', async () => {
		const { land, calls } = goLanding();
		const run = createBookRun(
			[
				sheetOf('suppliers', keys(1, 'S'), { refused: 'the sheet has no "Name" column' }),
				sheetOf('products', keys(1, 'P'), { denied: true }),
				sheetOf('batches', []),
				sheetOf('customers', keys(1, 'C'))
			],
			'company.xlsx',
			land
		);
		expect(run.sheets.map((s) => s.state)).toEqual(['skipped', 'skipped', 'skipped', 'waiting']);
		await run.start();
		expect(calls.map((c) => c.key)).toEqual([
			'customers',
			'customer_accounts',
			'customers',
			'customer_accounts'
		]);
		// a sheet that is not sent stops nothing: Go judges the keys its dependents name
		expect(run.sheets.map((s) => s.state)).toEqual(['skipped', 'skipped', 'skipped', 'done']);
	});

	it("re-reads each kind's lists after its last commit", async () => {
		const invalidate = vi.spyOn(h.qc, 'invalidateQueries');
		const { land } = goLanding();
		const run = createBookRun([sheetOf('suppliers', keys(1, 'S'))], 'company.xlsx', land);
		await run.start();
		const keysInvalidated = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
		expect(keysInvalidated).toContainEqual(['imports']);
		expect(keysInvalidated).toContainEqual(['purchase']);
	});
});
