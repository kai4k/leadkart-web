/**
 * The whole-workbook import, file to Done (`book/book-import.svelte.ts`): a picked workbook read in the worker and
 * checked by the v1 rules (a refusal says why on Upload), Review, the run, and the result workbook.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
import { createBookImport } from '#lib/features/imports/book/book-import.svelte.ts';
import type { RawBook } from '#lib/features/imports/book/book-raw-cells.ts';
import { ReadFileError } from '#lib/features/imports/read-file.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { fake } from '../../../support/fake/vitest.ts';

beforeEach(() => {
	h.qc = new QueryClient();
});

const RAW: RawBook = {
	sheetNames: ['Read me', 'Suppliers', 'Customers'],
	readMe: { 'Workbook version': '1' },
	sheets: [
		{
			name: 'Suppliers',
			headers: ['Source key', 'Name'],
			rows: [{ number: 2, cells: ['S1', 'Zen'] }],
			merges: []
		},
		{
			name: 'Customers',
			headers: ['Source key', 'Name'],
			rows: [{ number: 2, cells: ['C1', 'Om'] }],
			merges: []
		}
	]
};

const created = vi.fn((_key: string, body: { rows: Array<Record<string, string>> }) =>
	Promise.resolve(
		body.rows.map((row, index) =>
			fake(BulkLandedRow, { index, source_key: row.source_key ?? '', state: 'created' })
		)
	)
);

function setUp(read: (file: File, names: readonly string[]) => Promise<RawBook>) {
	const write = vi.fn(() => Promise.resolve(new Blob(['x'])));
	const flow = createBookImport({
		may: (key) => key === 'suppliers',
		land: created,
		read,
		write
	});
	return { flow, write };
}

const file = new File(['x'], 'company.xlsx');

describe('createBookImport', () => {
	it('reads the v1 sheets of a picked workbook and opens Review', async () => {
		const read = vi.fn(() => Promise.resolve(RAW));
		const { flow } = setUp(read);
		expect(flow.step).toBe('upload');
		await flow.load(file);
		expect(read).toHaveBeenCalledWith(
			file,
			['Suppliers', 'Products', 'Batches', 'Customers', 'Open bills'],
			expect.any(AbortSignal)
		);
		expect(flow.step).toBe('review');
		expect(flow.fileName).toBe('company.xlsx');
		expect(flow.book?.sheets.map((s) => [s.name, s.denied])).toEqual([
			['Suppliers', false],
			['Customers', true]
		]);
	});

	it('a workbook that is not v1, or not read, stays on Upload and says why', async () => {
		const { flow } = setUp(() => Promise.resolve({ ...RAW, readMe: { 'Workbook version': '2' } }));
		await flow.load(file);
		expect(flow.step).toBe('upload');
		expect(flow.error).toBe('This is a version 2 workbook. This importer reads version 1.');

		const unread = setUp(() => {
			return Promise.reject(new ReadFileError('not_xlsx'));
		}).flow;
		await unread.load(new File(['x'], 'company.csv'));
		expect(unread.error).toBe('This is not an .xlsx workbook. Save it as .xlsx and try again.');
	});

	it('Import runs the sheets the person may import, to Done; the result is written in the worker', async () => {
		const { flow, write } = setUp(() => Promise.resolve(RAW));
		await flow.load(file);
		await flow.start();
		expect(created.mock.calls.map(([key]) => key)).toEqual(['suppliers', 'suppliers']);
		expect(flow.step).toBe('done');
		expect(flow.run?.sheets.map((s) => s.state)).toEqual(['done', 'skipped']);

		await flow.result();
		const [sheets] = write.mock.calls[0] as unknown as [Array<{ name: string; rows: unknown[][] }>];
		expect(sheets.map((s) => s.name)).toEqual(['Suppliers', 'Customers']);
		expect(sheets[1]!.rows[2]).toContain("sheet not imported: you can't import customers");
	});

	it('Back from Review returns to Upload with nothing kept', async () => {
		const { flow } = setUp(() => Promise.resolve(RAW));
		await flow.load(file);
		flow.back();
		expect(flow.step).toBe('upload');
		expect(flow.book).toBeUndefined();
	});
});
