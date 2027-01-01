/**
 * The workbook kinds (`imports/workbook/`): one keyed table of the v1 sheets, checked against Go's own layout at the
 * commit pinned in SOURCE.json (skipped with a notice without a Go checkout) and against the generated contract's row
 * schemas; and the one builder that makes an import kind of each entry.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('#lib/features/imports/workbook/workbook-land.ts', () => ({ sendSheetChunk: vi.fn() }));
import SOURCE from '#lib/api/generated/SOURCE.json';
import { BulkImportBatchRow } from '#lib/api/generated/contract/schema/BulkImportBatchRow.ts';
import { BulkImportOpeningPayableRow } from '#lib/api/generated/contract/schema/BulkImportOpeningPayableRow.ts';
import { CustomerAccountImportRow } from '#lib/api/generated/contract/schema/CustomerAccountImportRow.ts';
import { CustomerImportRow } from '#lib/api/generated/contract/schema/CustomerImportRow.ts';
import { OpeningReceivableImportRow } from '#lib/api/generated/contract/schema/OpeningReceivableImportRow.ts';
import { BulkImportProductRow } from '#lib/api/generated/contract/schema/BulkImportProductRow.ts';
import { BulkImportSupplierRow } from '#lib/api/generated/contract/schema/BulkImportSupplierRow.ts';
import { sendSheetChunk } from '#lib/features/imports/workbook/workbook-land.ts';
import type { DraftRow, RowVerdict } from '#lib/features/imports/types.ts';
import {
	workbookImportKind,
	workbookRow,
	type WorkbookRow
} from '#lib/features/imports/workbook/workbook-kind.ts';
import {
	INFO_HEADERS,
	SHEET_ORDER,
	WORKBOOK_SHEETS,
	kindColumns,
	sheetHeaders,
	sheetRequiredHeaders,
	type V1SheetKey,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from '#lib/features/imports/workbook/workbook-sheets.ts';

// the v1 workbook's sheets (the leads workbook's are checked in leads-book.test.ts)
const KINDS: V1SheetKey[] = [...SHEET_ORDER];
/** Go's CLI keys each sheet (`layout.go` `sheet(name, key, ...)`); the web's key of the Open bills sheet differs. */
const GO_SHEET: Readonly<Record<string, WorkbookSheetKey>> = {
	suppliers: 'suppliers',
	products: 'products',
	batches: 'batches',
	customers: 'customers',
	opening_bills: 'open_bills'
};
const goDir = resolve(process.env.LEADKART_GO_DIR ?? '../leadkart-go');
const LAYOUT = 'cmd/import-workbook/workbook/layout.go';

type GoColumn = { header: string; member: string; type: string; choices: string[] };
/** `required`: the headers a sheet is not read without (Go's `Required`: Source key, and the name column when every row needs it). */
type GoSheet = {
	sheet: string;
	kind: string;
	nameColumn: string;
	required: string[];
	columns: GoColumn[];
};

/** Go's `V1()` at the pinned commit, read from its source: each sheet and its member columns, or null. */
function goLayout(): GoSheet[] | null {
	if (!existsSync(join(goDir, '.git'))) return null;
	const r = spawnSync('git', ['-C', goDir, 'show', `${SOURCE.commit}:${LAYOUT}`], {
		encoding: 'utf8',
		shell: false
	});
	if (r.status !== 0) throw new Error(`cannot read ${LAYOUT} at ${SOURCE.commit}: ${r.stderr}`);
	// a member is a string, or a string constant of the file (`partyKindMember`)
	const constants = Object.fromEntries(
		[...r.stdout.matchAll(/^const (\w+) = "([^"]*)"/gm)].map((m) => [m[1]!, m[2]!])
	);
	const memberOf = (literal: string | undefined, name: string | undefined) =>
		literal ?? constants[name ?? ''] ?? `<unknown constant ${name}>`;
	const body = r.stdout.slice(r.stdout.indexOf('func V1()'));
	const column =
		/(text|money|whole|date|choice)\("([^"]+)", (?:"([^"]+)"|(\w+))((?:, "[^"]+")*)\)|Column\{Name: "([^"]+)", Member: "([^"]+)", Type: (\w+)\}/g;
	return body
		.split(/\bsheet\(/)
		.slice(1)
		.map((block) => {
			const [, sheet, kind, nameColumn] = /^"([^"]+)", "([^"]+)", "([^"]*)"/.exec(block)!;
			const required = [
				'Source key',
				...[...block.matchAll(/required\((?:text|money|whole|date|choice)\("([^"]+)"/g)].map(
					(m) => m[1]!
				)
			];
			const columns: GoColumn[] = [
				{ header: 'Source key', member: 'source_key', type: 'text', choices: [] }
			];
			for (const m of block.matchAll(column)) {
				if (m[1])
					columns.push({
						header: m[2]!,
						member: memberOf(m[3], m[4]),
						type: m[1],
						choices: [...(m[5] ?? '').matchAll(/"([^"]+)"/g)].map((c) => c[1]!)
					});
				else columns.push({ header: m[6]!, member: m[7]!, type: m[8]!.toLowerCase(), choices: [] });
			}
			return { sheet, kind, nameColumn: nameColumn!, required, columns };
		});
}

describe('WORKBOOK_SHEETS', () => {
	const go = goLayout();
	if (go === null) console.warn(`[workbook-kinds.test] Go parity skipped: no checkout at ${goDir}`);

	it.skipIf(go === null)(
		"is Go's v1 layout at the pinned commit, sheet by sheet, in link order",
		() => {
			expect(go!.map((s) => GO_SHEET[s.kind])).toEqual([...SHEET_ORDER]);
			for (const s of go!) {
				const ours = WORKBOOK_SHEETS[GO_SHEET[s.kind]!];
				expect(ours.sheet, s.kind).toBe(s.sheet);
				expect(ours.nameColumn, s.kind).toBe(s.nameColumn);
				expect(sheetRequiredHeaders(ours), s.kind).toEqual(s.required);
				expect(
					ours.columns.map((c) => ({
						header: c.header,
						member: c.member,
						type: c.type,
						choices: c.type === 'choice' ? [...(c.choices ?? [])] : []
					})),
					s.kind
				).toEqual(s.columns);
			}
		}
	);

	// a sheet is the union of its kinds' rows: each kind's row is the contract's, member by member
	it("fills exactly the contract's row members, kind by kind", () => {
		const shapes: Partial<Record<WorkbookKindKey, { shape: object }>> = {
			suppliers: BulkImportSupplierRow,
			products: BulkImportProductRow,
			batches: BulkImportBatchRow,
			customers: CustomerImportRow,
			customer_accounts: CustomerAccountImportRow,
			opening_receivables: OpeningReceivableImportRow,
			opening_payables: BulkImportOpeningPayableRow
		};
		for (const [kind, shape] of Object.entries(shapes))
			expect(
				kindColumns(kind as WorkbookKindKey).map((c) => c.member),
				kind
			).toEqual(Object.keys(shape.shape));
	});

	it("lands every sheet's every column: a member no kind carries would be dropped", () => {
		for (const sheet of KINDS.map((key) => WORKBOOK_SHEETS[key])) {
			const carried = new Set(
				sheet.kinds.flatMap((route) => kindColumns(route.kind).map((c) => c.member))
			);
			// the party kind routes an open bill: neither kind carries it
			const dropped = sheet.columns.map((c) => c.member).filter((m) => !carried.has(m));
			expect(dropped).toEqual(sheet.sheet === 'Open bills' ? ['party_kind'] : []);
		}
	});

	// a sheet is read with only these (the CLI's rule, workbook-v1.md); a row may need more (`required`, below)
	it('reads a sheet with its source key and, when every row needs it, its name column', () => {
		expect(KINDS.map((kind) => sheetRequiredHeaders(WORKBOOK_SHEETS[kind]))).toEqual([
			['Source key', 'Name'],
			['Source key', 'Name'],
			['Source key', 'Batch number'],
			['Source key', 'Name'],
			// a bill number only for a Bill: the sheet is read without it
			['Source key']
		]);
	});

	it('requires what Go refuses a row without, and nothing else', () => {
		const required = (kind: WorkbookSheetKey) =>
			WORKBOOK_SHEETS[kind].columns.filter((c) => c.required).map((c) => c.member);
		expect(required('suppliers')).toEqual(['source_key', 'name']);
		expect(required('products')).toEqual(['source_key', 'name']);
		expect(required('batches')).toEqual(['source_key', 'product_key', 'batch_number']);
		expect(required('customers')).toEqual(['source_key', 'name']);
		// a bill number only for a Bill: Go judges each row
		expect(required('open_bills')).toEqual([
			'source_key',
			'party_kind',
			'party_key',
			'bill_date',
			'open_amount'
		]);
	});
});

const rowOf = (index: number, row: WorkbookRow, verdict: RowVerdict = { state: 'unchecked' }) =>
	({ index, source: [], values: row, row, verdict, excluded: false }) as DraftRow<WorkbookRow>;
const noMatch = () => undefined;

describe('workbookImportKind', () => {
	beforeEach(() => {
		vi.mocked(sendSheetChunk).mockReset();
	});

	it.each(KINDS)('%s: one field per column, the v1 header its label and first alias', (key) => {
		const kind = workbookImportKind(key);
		const sheet = WORKBOOK_SHEETS[key];
		// the import log's kind of the page: the sheet's first kind
		expect(kind.key).toBe(sheet.kinds[0]?.kind);
		expect(kind.fields.map((f) => f.key)).toEqual(sheet.columns.map((c) => c.member));
		for (const [i, field] of kind.fields.entries()) {
			expect(field.label).toBe(sheet.columns[i]!.header);
			expect(field.aliases[0]).toBe(sheet.columns[i]!.header);
			expect(field.required).toBe(sheet.columns[i]!.required === true);
		}
		expect(kind.template.headers).toEqual(sheetHeaders(sheet));
		expect(kind.cells).toBe('values');
		// a Go field a column carries is named once, on the column: `labels` holds only fields no column carries
		for (const column of sheet.columns.filter((c) => c.field))
			expect(Object.keys(sheet.labels)).not.toContain(column.field);
		expect(kind.perRow?.labels).toMatchObject(sheet.labels);
		for (const column of sheet.columns.filter((c) => c.field))
			expect(kind.perRow?.cellOf[column.field!]).toBe(column.member);
		// a row's key is held once per kind that takes the row (an open bill's party kind chooses its kind)
		const row = { source_key: 'K1', name: 'x', party_kind: 'Customer' };
		expect(kind.perRow?.keysOf(row)).toEqual(
			sheet.kinds
				.filter((route) => route.accepts?.(row) ?? true)
				.map((route) => ({ kind: route.kind, key: 'K1' }))
		);
	});

	it("a column Go calls by its own name: Go's notes and errors on it mark that column (inventory's field names)", () => {
		expect(workbookImportKind('products').perRow?.cellOf).toEqual({ gst_rate: 'gst_percent' });
		expect(workbookImportKind('batches').perRow?.cellOf).toEqual({ expiry_date: 'expiry' });
		expect(workbookImportKind('suppliers').perRow?.cellOf).toEqual({});
		// named as its column, without the column's format hint
		expect(workbookImportKind('products').perRow?.labels.gst_rate).toBe('GST %');
		expect(workbookImportKind('batches').perRow?.labels.expiry_date).toBe('Expiry');
	});

	it('edits an email column as an address, a mobile column on the phone keypad', () => {
		const email = workbookImportKind('suppliers').fields.find((f) => f.key === 'email');
		expect(email?.editor).toBe('email');
		const customers = workbookImportKind('customers').fields;
		expect(customers.find((f) => f.key === 'phone')?.editor).toBe('phone');
		expect(customers.find((f) => f.key === 'owner_mobile')?.editor).toBe('phone');
		expect(customers.find((f) => f.key === 'name')?.editor).toBe('text');
	});

	it('maps a fixed list as a value set, and nothing else', () => {
		expect(workbookImportKind('suppliers').valueSets.map((s) => [s.key, s.column])).toEqual([
			['kind', 'kind'],
			['status', 'status']
		]);
		expect(workbookImportKind('products').valueSets.map((s) => s.key)).toEqual(['status']);
		expect(workbookImportKind('batches').valueSets).toEqual([]);
		expect(workbookImportKind('open_bills').valueSets.map((s) => s.key)).toEqual([
			'party_kind',
			'entry'
		]);
		const [kind] = workbookImportKind('suppliers').valueSets;
		expect(kind!.required).toBe(false);
		expect(kind!.target.kind === 'options' && kind!.target.options()).toEqual(
			['Manufacturer', 'Supplier', 'Packing', 'Other'].map((v) => ({ value: v, label: v }))
		);
	});

	describe('recognise', () => {
		const kind = workbookImportKind('batches');
		const headers = sheetHeaders(WORKBOOK_SHEETS.batches);

		it('takes a v1 sheet by its exact headers, in any order, with the information columns', () => {
			const found = [...INFO_HEADERS, ...[...headers].reverse()];
			const columns = kind.recognise(found);
			expect(columns).not.toBeNull();
			for (const [field, at] of Object.entries(columns!)) {
				const column = WORKBOOK_SHEETS.batches.columns.find((c) => c.member === field)!;
				expect(found[at]).toBe(column.header);
			}
		});

		it('takes a sheet without its optional columns', () => {
			expect(kind.recognise(['Source key', 'Product key', 'Batch number'])).toEqual({
				source_key: 0,
				product_key: 1,
				batch_number: 2
			});
		});

		it('leaves the columns to the person when a required column is missing, or a header is not v1', () => {
			expect(kind.recognise(['Source key', 'Batch number'])).toBeNull();
			expect(kind.recognise([...headers, 'Rack'])).toBeNull();
			expect(kind.recognise(headers.map((h) => h.toUpperCase()))).toBeNull();
		});
	});

	describe('toRow', () => {
		it('sends each member as text, trimmed, and leaves an empty cell out', () => {
			const kind = workbookImportKind('suppliers');
			expect(
				kind.toRow({ source_key: ' S1 ', name: 'Zenlabs', city: '', pincode: '134113' }, noMatch)
			).toEqual({ source_key: 'S1', name: 'Zenlabs', pincode: '134113' });
		});

		it('undoes what Excel and a typist add, as the CLI does: money, yes/no, a month, a date-time', () => {
			const products = workbookImportKind('products');
			expect(
				products.toRow({ default_sale_rate: '₹ 1,24,500.50', own_brand: 'TRUE' }, noMatch)
			).toEqual({ default_sale_rate: '124500.50', own_brand: 'yes' });
			expect(products.toRow({ own_brand: 'No' }, noMatch)).toEqual({ own_brand: 'no' });
			expect(products.toRow({ own_brand: 'FALSE' }, noMatch)).toEqual({ own_brand: 'no' });
			const batches = workbookImportKind('batches');
			expect(
				batches.toRow(
					{ expiry: '2027-04-30', manufacture_date: '2025-05-10T00:00:00Z', mrp: '₹30' },
					noMatch
				)
			).toEqual({ expiry: '2027-04', manufacture_date: '2025-05-10', mrp: '30' });
			// a comma is taken out only where it groups thousands (Indian or international): Go refuses the rest
			for (const mrp of ['1,24,500', '124,500', '-1,200.50'])
				expect(products.toRow({ default_sale_rate: mrp }, noMatch)).toEqual({
					default_sale_rate: mrp.replaceAll(',', '')
				});
			for (const mrp of ['12,50', '1,2,3', '12,34.5', '1.200,50'])
				expect(products.toRow({ default_sale_rate: mrp }, noMatch)).toEqual({
					default_sale_rate: mrp
				});
			// anything else is Go's to judge
			expect(batches.toRow({ expiry: 'Apr 2027', opening_stock: '1,200' }, noMatch)).toEqual({
				expiry: 'Apr 2027',
				opening_stock: '1,200'
			});
		});

		// Go's `isoTime` (normalise.go) on a text with a T: time.Parse with RFC 3339 (fraction optional), the same with no
		// zone, or no seconds; the cases were run through Go's own function
		it.each([
			['2027-03-15T10:30', '2027-03', '2027-03-15'],
			['2027-03-15T9:30:00Z', '2027-03', '2027-03-15'],
			['2027-03-15T10:30:00.123456789123', '2027-03', '2027-03-15'],
			['2027-03-15T10:30:00,5+05:30', '2027-03', '2027-03-15'],
			['2027-03-31T23:30:00-05:00', '2027-03', '2027-03-31'],
			['2027-03-15T10:30:00+24:00', '2027-03', '2027-03-15'],
			['2027-03-15T10:30:00+05:60', '2027-03', '2027-03-15'],
			['2028-02-29T00:00', '2028-02', '2028-02-29'],
			['2000-02-29T00:00', '2000-02', '2000-02-29'],
			['0000-02-29T00:00', '0000-02', '0000-02-29']
		])('a whole workbook cuts a text %s as Go does: %s, %s', (text, month, date) => {
			expect(workbookRow('batches', { expiry: text, manufacture_date: text }, {})).toEqual({
				expiry: month,
				manufacture_date: date
			});
		});

		it.each([
			'2027-03-15T10',
			'2027-03-15T10:30Z',
			'2027-03-15T10:30.5',
			'2027-03-15T1:3',
			'2027-03-15T010:30',
			'2027-03-15t10:30',
			'2027-03-15T10:30:00z',
			'2027-03-15T10:30:00.',
			'2027-03-15T10:30:00+0530',
			'2027-03-15T10:30:00+25:00',
			'2027-03-15T10:30:00+05:61',
			'2027-03-15T24:00:00',
			'2027-03-15T10:60',
			'2027-03-15T10:30:60',
			'2027-13-15T10:30',
			'2027-03-00T10:30',
			'2027-02-30T10:30:00',
			'2027-02-29T00:00',
			'1900-02-29T00:00'
		])('a whole workbook sends a text Go does not read as a date-time as written: %s', (text) => {
			expect(workbookRow('batches', { expiry: text, manufacture_date: text }, {})).toEqual({
				expiry: text,
				manufacture_date: text
			});
		});

		it('sends a fixed list value as matched, else as written (Go decides)', () => {
			const kind = workbookImportKind('open_bills');
			const match = (set: string, value: string) =>
				set === 'party_kind' && value === 'Cust' ? 'Customer' : undefined;
			expect(kind.toRow({ party_kind: 'Cust', entry: 'Debit note' }, match)).toEqual({
				party_kind: 'Customer',
				entry: 'Debit note'
			});
		});
	});

	it('sends rows in file order, one at a time', () => {
		const kind = workbookImportKind('suppliers');
		const rows = [rowOf(0, { source_key: 'A' }), rowOf(1, { source_key: 'B' })];
		const { order, groupOf } = kind.order(rows);
		expect(order).toEqual([0, 1]);
		expect(groupOf(rows[0]!)).toBeUndefined();
		expect(kind.context(rows[1]!, new Set([0]), new Set([1]), rows)).toBe(rows[1]!.row);
		expect(kind.localChecks(rows).size).toBe(0);
	});

	it('rechecks an edited row with the rows of its key and every row held as a repeat', () => {
		const kind = workbookImportKind('suppliers');
		const repeat: RowVerdict = { state: 'fix', errors: { '': ['duplicate_in_workbook'] } };
		const rows = [
			rowOf(0, { source_key: 'A' }),
			rowOf(1, { source_key: 'B' }),
			rowOf(2, { source_key: 'A' }, repeat),
			rowOf(3, { source_key: 'C' }, repeat),
			rowOf(4, { source_key: 'D' })
		];
		expect(kind.recheckSet(0, rows)).toEqual([0, 2, 3]);
		expect(kind.recheckSet(4, rows)).toEqual([4, 2, 3]);
	});

	it('sends rows kind by kind: an open bill with a customer party first, a supplier next', () => {
		const kind = workbookImportKind('open_bills');
		const rows = [
			rowOf(0, { source_key: 'A', party_kind: 'Supplier' }),
			rowOf(1, { source_key: 'B', party_kind: 'Customer' }),
			rowOf(2, { source_key: 'C', party_kind: 'supplier' }),
			rowOf(3, { source_key: 'D', party_kind: 'Customer' })
		];
		expect(kind.order(rows).order).toEqual([1, 3, 0, 2]);
	});

	it('a row no kind takes is to fix here and not sent (an open bill with no party kind)', () => {
		const kind = workbookImportKind('open_bills');
		const rows = [
			rowOf(0, { source_key: 'A' }),
			rowOf(1, { source_key: 'B', party_kind: 'Partner' }),
			rowOf(2, { source_key: 'C', party_kind: 'Customer' })
		];
		expect(kind.localChecks(rows)).toEqual(
			new Map([
				[0, { party_kind: ['required'] }],
				[1, { party_kind: ['invalid'] }]
			])
		);
	});

	it("sends a chunk as the sheet's kinds", async () => {
		vi.mocked(sendSheetChunk).mockResolvedValue({ refused: false, results: [] });
		const body = {
			dry_run: true,
			import_id: 'i',
			file_name: 'f.xlsx',
			last_chunk: true,
			rows: [{ source_key: 'C1', name: 'Sharma Medicals' }]
		};
		await workbookImportKind('customers').send(body, 'cmd-1');
		expect(sendSheetChunk).toHaveBeenCalledWith(WORKBOOK_SHEETS.customers, body, 'cmd-1');
	});
});
