/**
 * The company workbook import page (`BookImport`), mounted with the worker and the gateway stubbed: a picked workbook
 * is refused with its reason or opens Review (each sheet, its rows, its warnings, what it will do); Import runs every
 * sheet the person may import, Done counts each sheet and links the Import inbox, and the result downloads.
 */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// Done's links are checked by where they go: Kit's resolve, filled
vi.mock('$app/paths', async () => ({
	resolve: (await import('../helpers/kit-resolve.ts')).fillRoute
}));
import { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('#lib/features/imports/read-file.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	readBookFile: vi.fn(),
	writeResultFile: vi.fn()
}));
vi.mock('#lib/features/imports/workbook/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	landRows: vi.fn()
}));
vi.mock('#lib/utils/save-file.ts', () => ({ saveFile: vi.fn() }));
// Review's GST tray reads the company's rates: none here (the tray's own test covers it)
vi.mock('#lib/features/company-settings/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	activeGstRatesQuery: () => ({ data: undefined, isPending: false, isFetching: false })
}));

import { BookImport } from '#lib/features/imports/book-app.ts';
import type { RawBook } from '#lib/features/imports/book/book-raw-cells.ts';
import { readBookFile, writeResultFile } from '#lib/features/imports/read-file.ts';
import { ConflictError } from '#lib/api/api-errors.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { landRows } from '#lib/features/imports/workbook/api.ts';
import { saveFile } from '#lib/utils/save-file.ts';
import { fake } from '../../support/fake/vitest.ts';
import { until } from '../helpers/wait.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.qc = new QueryClient();
	vi.mocked(readBookFile).mockReset();
	vi.mocked(landRows).mockReset();
	vi.mocked(saveFile).mockReset();
	vi.mocked(writeResultFile).mockResolvedValue(new Blob(['x']));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const RAW: RawBook = {
	sheetNames: ['Read me', 'Suppliers', 'Batches', 'Customers', 'Lists'],
	readMe: { 'Workbook version': '1' },
	sheets: [
		{
			name: 'Suppliers',
			headers: ['Source key', 'Name', 'Old code'],
			rows: [
				{ number: 2, cells: ['S1', 'Zen', 'z'] },
				{ number: 3, cells: ['S2', 'Acme', 'a'] }
			],
			merges: []
		},
		{
			name: 'Batches',
			headers: ['Source key', 'Product key'],
			rows: [{ number: 2, cells: ['B1', 'P1'] }],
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

function render(may: ComponentProps<typeof BookImport>['may']) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(BookImport, {
		target,
		props: { may, back: { href: '/settings/tenant', label: 'Tenant Settings' } }
	});
	flushSync();
}

async function pick(raw: RawBook | Error) {
	if (raw instanceof Error) vi.mocked(readBookFile).mockRejectedValueOnce(raw);
	else vi.mocked(readBookFile).mockResolvedValueOnce(raw);
	const input = await until(() => {
		const found = target.querySelector<HTMLInputElement>('input[type="file"]');
		if (!found) throw new Error('no file input');
		return found;
	});
	Object.defineProperty(input, 'files', {
		configurable: true,
		value: [new File(['x'], 'company.xlsx')]
	});
	input.dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
}

const text = () => target.textContent ?? '';
const press = async (name: string) => {
	const found = await until(() => {
		const b = [...target.querySelectorAll<HTMLButtonElement>('button')].find(
			(el) => el.textContent?.trim() === name
		);
		if (!b) throw new Error(`no button ${name}`);
		return b;
	});
	await until(() => expect(found.disabled).toBe(false));
	found.click();
	flushSync();
};
const row = (name: string) =>
	[...target.querySelectorAll('tbody tr')].find((tr) => tr.textContent?.includes(name))
		?.textContent ?? '';

describe('BookImport', () => {
	it('a workbook that is not v1 is refused on Upload with its reason', async () => {
		render(['suppliers']);
		await pick({ ...RAW, readMe: { 'Workbook version': '3' } });
		await until(() =>
			expect(text()).toContain('This is a version 3 workbook. This importer reads version 1.')
		);
		expect(target.querySelector('table')).toBeNull();
	});

	it('Review shows each sheet, its warnings and what it will do; the notes say what is ignored', async () => {
		render(['suppliers', 'customers', 'customer_accounts']);
		await pick(RAW);
		await until(() => expect(row('Suppliers')).toContain('Imports 2 rows'));
		expect(row('Suppliers')).toContain('1'); // the unknown column
		expect(row('Batches')).toContain("Not imported: you can't import batches");
		expect(row('Customers')).toContain('Imports 1 row');
		expect(text()).toContain('Sheet "Lists" is not a v1 sheet: ignored');
		expect(text()).toContain('Suppliers: column "Old code" is not a v1 column: ignored');
		// one primary action
		expect([...target.querySelectorAll('button')].map((b) => b.textContent?.trim())).toContain(
			'Import'
		);
	});

	it('Import lands each sheet, Done counts it and links the inbox; the result downloads', async () => {
		vi.mocked(landRows).mockImplementation((_path, body) =>
			Promise.resolve(
				body.rows.map((r, index) =>
					fake(BulkLandedRow, {
						index,
						source_key: (r as Record<string, string>).source_key ?? '',
						state: (r as Record<string, string>).source_key === 'S2' ? 'to_fix' : 'created'
					})
				)
			)
		);
		render(['suppliers', 'customers', 'customer_accounts']);
		await pick(RAW);
		await press('Import');
		await until(() => expect(text()).toContain('Download the result'));
		expect(vi.mocked(landRows).mock.calls.map(([path, body]) => `${path}:${body.dry_run}`)).toEqual(
			[
				'/v1/purchase/suppliers/bulk:true',
				'/v1/crm/customers/bulk:true',
				'/v1/orders/customer-accounts/bulk:true',
				'/v1/purchase/suppliers/bulk:false',
				'/v1/crm/customers/bulk:false',
				'/v1/orders/customer-accounts/bulk:false'
			]
		);
		expect(row('Suppliers')).toMatch(/Suppliers1001Imported/);
		const inbox = [...target.querySelectorAll('a')].find((a) =>
			a.textContent?.includes('Import inbox')
		);
		expect(inbox?.getAttribute('href')).toBe('/purchase/import-inbox');

		await press('Download the result');
		await until(() => expect(saveFile).toHaveBeenCalledTimes(1));
		expect(vi.mocked(saveFile).mock.calls[0]![1]).toBe('company-result.xlsx');
	});

	it('a sheet that fails: Done says the other sheets were imported', async () => {
		vi.mocked(landRows).mockImplementation((path, body) =>
			path === '/v1/purchase/suppliers/bulk'
				? Promise.reject(new ConflictError())
				: Promise.resolve(
						body.rows.map((_r, index) => fake(BulkLandedRow, { index, state: 'created' }))
					)
		);
		render(['suppliers', 'customers', 'customer_accounts']);
		await pick(RAW);
		await press('Import');
		await until(() => expect(text()).toContain('Download the result'));
		expect(text()).toContain(
			'A sheet that failed stopped only the rows that name a record of it: everything else was imported.'
		);
	});

	it('a result that cannot be written says so, and Download stays to try again', async () => {
		vi.mocked(landRows).mockImplementation((_path, body) =>
			Promise.resolve(
				body.rows.map((_r, index) => fake(BulkLandedRow, { index, state: 'created' }))
			)
		);
		vi.mocked(writeResultFile).mockRejectedValueOnce(new Error('worker gone'));
		render(['suppliers']);
		await pick(RAW);
		await press('Import');
		await press('Download the result');
		await until(() => expect(text()).toContain('The result could not be written. Try again.'));
		expect(saveFile).not.toHaveBeenCalled();
		await press('Download the result');
		await until(() => expect(saveFile).toHaveBeenCalledTimes(1));
		expect(text()).not.toContain('The result could not be written.');
	});
});
