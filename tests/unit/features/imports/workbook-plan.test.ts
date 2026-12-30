/**
 * How the single-sheet wizard commits a sheet (`workbookImportKind(...).plan`), from the one plan the whole-workbook run
 * uses (`workbook/workbook-plan.ts`): each kind of the sheet is its own import with its own requests, and its last request alone
 * ends it. The keys a dry run assumes are worked out per kind, and a row of a kind the person may not import is to fix
 * here, never sent.
 */
import { describe, expect, it } from 'vitest';
import { assumedKeys } from '#lib/features/imports/import-request-bodies.ts';
import { takenValue } from '#lib/features/imports/import-taken-values.ts';
import type { DraftRow, RowVerdict } from '#lib/features/imports/types.ts';
import {
	workbookImportKind,
	type WorkbookRow
} from '#lib/features/imports/workbook/workbook-kind.ts';
import { creditImportsOf, derivedId } from '#lib/features/imports/workbook/workbook-land.ts';
import { planKinds } from '#lib/features/imports/workbook/workbook-plan.ts';
import { routeSheetRows } from '#lib/features/imports/workbook/workbook-route.ts';
import { routeCarries, WORKBOOK_SHEETS } from '#lib/features/imports/workbook/workbook-sheets.ts';

const ready: RowVerdict = { state: 'ready', warnings: [] };

/** Draft rows of `rows`, each ready (a draft row is its sheet row and where it stands). */
const draftRows = (rows: WorkbookRow[], verdict: RowVerdict = ready): DraftRow<WorkbookRow>[] =>
	rows.map((row, index) => ({
		index,
		source: [],
		values: {},
		row,
		verdict,
		excluded: false
	}));

const customers = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ source_key: `C${i}`, name: `Customer ${i}` }));
const bills = (n: number, party_kind: string, prefix: string) =>
	Array.from({ length: n }, (_, i) => ({
		source_key: `${prefix}${i}`,
		party_kind,
		party_key: `P${i}`,
		bill_date: '2025-02-14',
		open_amount: '1'
	}));
const shape = (plan: ReturnType<typeof planKinds>) =>
	plan.map((chunk) => [chunk.kind, chunk.rows.length, chunk.last]);

describe("the wizard's commit plan", () => {
	it("the customers import gets last_chunk only on its true last chunk, and so does its accounts' import", () => {
		const kind = workbookImportKind('customers');
		const plan = kind.plan!(draftRows(customers(600)), 'c.xlsx');
		expect(plan.map((p) => [p.leg, p.rows.length, p.last])).toEqual([
			['customers', 500, false],
			['customers', 100, true],
			['customer_accounts', 500, false],
			['customer_accounts', 100, true]
		]);
	});

	// lane DR (BFF 5y): a commit carries back what its rows took that earlier commits took; it must fit beside them
	it("each kind's requests fit every value its rows took on the dry run: at most 500, the kind's own", () => {
		const kind = workbookImportKind('customers');
		const rows = draftRows(customers(600)).map((row, i) => ({
			...row,
			verdict: {
				...ready,
				takes: {
					key: `C${i}`,
					values: [
						takenValue('customers', `+9198765${String(i).padStart(5, '0')}`),
						takenValue('customers', `e${i}`)
					]
				}
			}
		}));
		const plan = kind.plan!(rows, 'c.xlsx');
		// two values a customer: 250 a request; its accounts take none of them
		expect(plan.map((p) => [p.leg, p.rows.length, p.last])).toEqual([
			['customers', 250, false],
			['customers', 250, false],
			['customers', 100, true],
			['customer_accounts', 500, false],
			['customer_accounts', 100, true]
		]);
	});

	it('Open bills: when a leg boundary falls on a chunk boundary, both kinds still end their imports', () => {
		const kind = workbookImportKind('open_bills');
		const rows = [...bills(500, 'Customer', 'R'), ...bills(500, 'Supplier', 'S')];
		const plan = kind.plan!(draftRows(rows), 'b.xlsx');
		expect(plan.map((p) => [p.leg, p.rows.length, p.last])).toEqual([
			['opening_receivables', 500, true],
			['opening_payables', 500, true]
		]);
	});

	it("is the whole-workbook run's own plan: the same cut, row for row", () => {
		const rows = [...bills(3, 'Customer', 'R'), ...bills(2, 'Supplier', 'S')];
		const sheet = WORKBOOK_SHEETS.open_bills;
		const own = planKinds(sheet, rows, 'b.xlsx');
		const wizard = workbookImportKind('open_bills').plan!(draftRows(rows), 'b.xlsx');
		expect(wizard.map((p) => [p.leg, p.rows.map((r) => r.index), p.last])).toEqual(
			own.map((p) => [p.kind, [...p.at], p.last])
		);
		expect(shape(own)).toEqual([
			['opening_receivables', 3, true],
			['opening_payables', 2, true]
		]);
	});

	it('a row no kind takes (an open bill with no party kind) is not in any request', () => {
		const rows = [{ source_key: 'X', party_key: 'P' }, ...bills(1, 'Supplier', 'S')];
		const plan = workbookImportKind('open_bills').plan!(draftRows(rows), 'b.xlsx');
		expect(plan.map((p) => [p.leg, p.rows.map((r) => r.index)])).toEqual([
			['opening_payables', [1]]
		]);
	});
});

describe('the keys a dry run assumes, per kind', () => {
	it('a key an earlier row holds is assumed for its own kind: a supplier bill is not the customer bill of the same key', () => {
		const kind = workbookImportKind('open_bills');
		const rows = draftRows([
			...bills(1, 'Customer', 'OB'),
			...bills(1, 'Supplier', 'OB'),
			...bills(1, 'Customer', 'OB')
		]);
		// chunk: the second customer bill and the supplier bill, each named OB0; only the customer bill repeats an earlier row
		expect(assumedKeys(kind, rows, [rows[1]!, rows[2]!])).toEqual({
			opening_receivables: ['OB0']
		});
		// the supplier bill alone: the earlier OB0 is a receivable, another kind's key
		expect(assumedKeys(kind, rows, [rows[1]!])).toBeUndefined();
	});

	it('a Customers row holds its key for the customer and for its account', () => {
		const kind = workbookImportKind('customers');
		const rows = draftRows([{ source_key: 'C1' }, { source_key: 'C1' }]);
		expect(assumedKeys(kind, rows, [rows[1]!])).toEqual({
			customers: ['C1'],
			customer_accounts: ['C1']
		});
	});
});

describe('a kind the person may not import', () => {
	const may = (kind: string) => kind !== 'opening_payables';

	it('its rows are to fix here with the reason, the rows of the kinds they may import are not', () => {
		const kind = workbookImportKind('open_bills', may);
		const rows = draftRows([...bills(1, 'Customer', 'R'), ...bills(1, 'Supplier', 'S')]);
		expect(kind.localChecks(rows)).toEqual(new Map([[1, { '': ['not_permitted'] }]]));
	});

	it('is in no request', () => {
		const kind = workbookImportKind('open_bills', may);
		const rows = draftRows([...bills(1, 'Customer', 'R'), ...bills(2, 'Supplier', 'S')]);
		expect(kind.plan!(rows, 'b.xlsx').map((p) => p.leg)).toEqual(['opening_receivables']);
	});

	it('a Customers row whose account the person may not import is to fix whole: no customer without its account', () => {
		const { legs, unrouted } = routeSheetRows(
			WORKBOOK_SHEETS.customers,
			customers(2),
			(kind) => kind !== 'customer_accounts'
		);
		expect(legs).toEqual([]);
		expect(unrouted.map((u) => [u.at, u.reason])).toEqual([
			[0, { field: '', code: 'not_permitted' }],
			[1, { field: '', code: 'not_permitted' }]
		]);
	});
});

describe('the past-imports lists of a sheet', () => {
	it('is one list per kind the person may import', () => {
		expect(workbookImportKind('customers').logs?.map((log) => log.kind)).toEqual([
			'customers',
			'customer_accounts'
		]);
		expect(
			workbookImportKind('customers', (kind) => kind === 'customers').logs?.map((log) => log.kind)
		).toEqual(['customers']);
	});
});

describe('a row a kind has answered is not sent to that kind again', () => {
	it('the commit plan, the dry run and the assumed keys leave the answered kind out', () => {
		const kind = workbookImportKind('customers');
		const rows = draftRows(customers(2)).map((row, i) =>
			i === 0 ? { ...row, answered: ['customers' as const] } : row
		);
		// C0's customer landed: only its account is sent; C1 goes to both
		expect(kind.plan!(rows, 'c.xlsx').map((r) => [r.leg, r.rows.map((x) => x.index)])).toEqual([
			['customers', [1]],
			['customer_accounts', [0, 1]]
		]);
		const sent = rows.map((row) => kind.context(row, new Set(), new Set(), rows));
		const routed = routeSheetRows(WORKBOOK_SHEETS.customers, sent);
		expect(routed.legs.map((leg) => [leg.route.kind, leg.rows.map((r) => r.at)])).toEqual([
			['customers', [1]],
			['customer_accounts', [0, 1]]
		]);
		// nothing of the marker reaches Go
		expect(routed.legs.every((leg) => leg.rows.every((r) => !('answered' in r.row)))).toBe(true);
		expect(kind.perRow!.keysOf(sent[0]!).map((k) => k.kind)).toEqual(['customer_accounts']);
	});
});

describe('the answered marker is never a member a kind carries', () => {
	it('no route of any sheet carries it, whether it lists members (only) or all but some (except)', () => {
		for (const sheet of Object.values(WORKBOOK_SHEETS)) {
			for (const route of sheet.kinds) expect(routeCarries(route, 'answered')).toBe(false);
			const rows = [{ source_key: 'K', party_kind: 'Customer', party_key: 'P', answered: 'x' }];
			const { legs } = routeSheetRows(sheet, rows);
			for (const leg of legs)
				for (const { row } of leg.rows) expect(row).not.toHaveProperty('answered');
		}
	});
});

describe('the credit imports of a landed sheet', () => {
	it('names both sides of an open-bills file, the payables under the derived id', () => {
		const id = '11111111-1111-4111-8111-111111111111';
		expect(creditImportsOf('open_bills', id)).toEqual([
			{ side: 'customer', importId: id },
			{ side: 'supplier', importId: derivedId(id, 'opening_payables') }
		]);
	});

	it('names none for any other sheet', () => {
		for (const key of ['suppliers', 'products', 'batches', 'customers'] as const)
			expect(creditImportsOf(key, 'x')).toEqual([]);
	});
});
