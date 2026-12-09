/**
 * The import wizard (Plan 2 Task 11) mounted with a fake kind and a stubbed gateway: a file is read (the reader is
 * stubbed: jsdom has no worker), its columns and values are matched, Go's dry run judges every row, rows are edited
 * in place or left out, Approve commits the ready ones, a stopped import re-checks, and the rows not imported
 * download as a CSV.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		// the past imports' names (`memberNamesQuery`): nobody to name in these tests
		{ createQuery: () => ({ data: undefined, isPending: false, isError: false, error: null }) }
	)
);
vi.mock('#lib/features/imports/read-file.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	readSpreadsheet: vi.fn()
}));
vi.mock('#lib/features/imports/queries.ts', () => ({
	pastImportsList: () => ({
		query: { isPending: false, isError: false, error: null },
		meta: undefined,
		sentinelRef: null,
		rootRef: null,
		items: [],
		state: 'ready',
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		truncated: false
	})
}));
vi.mock('#lib/utils/save-file.ts', () => ({ saveFile: vi.fn() }));

import { ConflictError } from '#lib/api/errors.ts';
import { ImportWizard } from '#lib/features/imports/app.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import type { BulkImportBody, SourceTable } from '#lib/features/imports/types.ts';
import { saveFile } from '#lib/utils/save-file.ts';
import { deferred, fakeKind, judge, tableOf, type FakeRow } from '../features/imports/fake-kind.ts';
import { quiet, shown, until } from '../helpers/wait.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.qc = new QueryClient();
	vi.mocked(readSpreadsheet).mockReset();
	vi.mocked(saveFile).mockReset();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const afterLinks = createRawSnippet((args: () => { importId: string }) => ({
	render: () => `<a href="/team?import=${args().importId}">Open the team</a>`
}));

function render(kind: ReturnType<typeof fakeKind>['kind']) {
	const onDone = vi.fn();
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ImportWizard as never, {
		target,
		props: { kind, back: { href: '/team', label: 'Back to the team' }, onDone, afterLinks }
	});
	flushSync();
	return { onDone };
}

/** Drops `table` in as the file `people.xlsx`. */
async function pick(table: SourceTable) {
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(table);
	const input = await until(() => {
		const found = target.querySelector<HTMLInputElement>('input[type="file"]');
		if (!found) throw new Error('no file input');
		return found;
	});
	Object.defineProperty(input, 'files', {
		configurable: true,
		value: [new File(['x'], 'people.xlsx')]
	});
	input.dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
}

const button = (name: string | RegExp) =>
	until(() => {
		const found = [...target.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
			typeof name === 'string'
				? b.textContent?.trim() === name || b.getAttribute('aria-label') === name
				: name.test(b.textContent?.trim() ?? '')
		);
		if (!found) throw new Error(`no button ${String(name)}`);
		return found;
	});
/** Presses the button once it is enabled (Approve waits for the check to settle). */
const press = async (name: string | RegExp) => {
	const found = await button(name);
	await until(() => expect(found.disabled).toBe(false));
	found.click();
	flushSync();
};
const text = () => target.textContent ?? '';
const dryRuns = (send: ReturnType<typeof fakeKind>['send']) =>
	send.mock.calls.filter(([body]) => body.dry_run).map(([body]) => body);
const commits = (send: ReturnType<typeof fakeKind>['send']) =>
	send.mock.calls.filter(([body]) => !body.dry_run).map(([body]) => body);
const names = (body: BulkImportBody<FakeRow>) => body.rows.map((r) => r.name);
const select = (el: HTMLSelectElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
};
const selectLabelled = (label: string) =>
	until(() => {
		const found = [...target.querySelectorAll<HTMLSelectElement>('select')].find((el) =>
			target.querySelector(`label[for="${el.id}"]`)?.textContent?.trim().startsWith(label)
		);
		if (!found) throw new Error(`no select labelled ${label}`);
		return found;
	});

/** A file the fake kind recognises: straight to Values (it has a value set), then Check rows into Review. */
async function reviewing(kind: ReturnType<typeof fakeKind>['kind'], people: readonly string[]) {
	await pick(tableOf(people));
	await press('Check rows');
	await until(() => expect(text()).toContain(`${people.length} rows`));
}

describe('ImportWizard', () => {
	it('walks Upload → Columns → Values → Review with a fake file', async () => {
		const { kind, send } = fakeKind();
		render(kind);
		expect(target.querySelector('h1')?.textContent).toContain('Import people');
		expect(text()).toContain('Excel or CSV, up to 20,000 rows');
		expect(target.querySelector('a[href="/import-templates/people.xlsx"]')?.textContent).toContain(
			'Download the template'
		);
		expect(text()).toContain('No imports yet');

		// headers the kind does not recognise: Columns, with the suggestion (Full name is the name field's alias)
		await pick({
			sheet: 'Sheet1',
			headers: ['Full name', 'Team', 'Tag'],
			rows: [
				['Asha', '', 'North'],
				['Ravi', '', 'north'],
				['Meena', '', 'South']
			],
			rowNumbers: [2, 3, 4]
		});
		const name = await selectLabelled('Name');
		expect(name.value).toBe('0');
		expect(text()).toContain('Asha');
		const boss = await selectLabelled('Boss');
		expect(boss.value).toBe('');
		select(name, '');
		expect((await button('Next')).disabled).toBe(true);
		expect(text()).toContain('Match a column for every required field');
		select(name, '0');
		await press('Next');

		// Values: each tag once, with its row count, mapped to the company's tags
		await until(() => expect(text()).toContain('2 rows'));
		expect(text()).toContain('1 row');
		select(await selectLabelled('North'), 't1');
		await press('Check rows');

		await until(() => expect(text()).toContain('3 rows · 3 ready · 0 need a fix'));
		const [check] = dryRuns(send);
		expect(names(check!)).toEqual(['Meena', 'Ravi', 'Asha']);
		expect(check!.rows.find((r) => r.name === 'Asha')?.tag).toBe('t1');
		expect(text()).toContain('Row 2');
	});

	it('Approve is disabled until at least one row is ready, and names the count', async () => {
		const { kind, send } = fakeKind();
		const answer = deferred<ReturnType<typeof judge>>();
		send.mockImplementationOnce(() => answer.promise);
		render(kind);
		await pick(tableOf(['a', 'b', 'bad-c']));
		await press('Check rows');

		const approve = await button(/^Approve/);
		expect(approve.disabled).toBe(true);
		expect(text()).toContain('Checking rows…');

		answer.resolve(judge(dryRuns(send)[0]!));
		await until(() => expect(approve.textContent?.trim()).toBe('Approve 2'));
		expect(approve.disabled).toBe(false);
		expect(text()).toContain('3 rows · 2 ready · 1 needs a fix');
	});

	it('editing a cell rechecks that row', async () => {
		const { kind, send } = fakeKind({ recheckSet: (index) => [index] });
		render(kind);
		await reviewing(kind, ['a', 'bad-b', 'c']);
		await until(() => expect(text()).toContain('Name is not valid.'));
		send.mockClear();

		await press('Edit name, row 4');
		await quiet();
		const field = await shown<HTMLInputElement>('[data-slot="popover-content"] input');
		field.value = 'b';
		field.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		field.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
		);
		flushSync();

		await until(() => expect(dryRuns(send)).toHaveLength(1));
		expect(names(dryRuns(send)[0]!)).toEqual(['b']);
		await until(() =>
			expect((target.textContent ?? '').includes('Name is not valid.')).toBe(false)
		);
		expect((await button(/^Approve/)).textContent?.trim()).toBe('Approve 3');
	});

	it('Leave out removes a row from the Approve count', async () => {
		const { kind } = fakeKind();
		render(kind);
		await reviewing(kind, ['a', 'b', 'c']);
		await until(async () =>
			expect((await button(/^Approve/)).textContent?.trim()).toBe('Approve 3')
		);

		const leaveOut = [...target.querySelectorAll<HTMLButtonElement>('button')].filter(
			(b) => b.textContent?.trim() === 'Leave out'
		);
		expect(leaveOut).toHaveLength(3);
		leaveOut[1]!.click();
		flushSync();

		await until(() => expect(text()).toContain('Put back'));
		expect((await button(/^Approve/)).textContent?.trim()).toBe('Approve 2');
	});

	it('a stopped import offers Re-check and continue', async () => {
		const { kind, send } = fakeKind();
		render(kind);
		await reviewing(kind, ['a', 'b']);
		const conflict = new ConflictError();
		conflict.code = 'import_conflict';
		send.mockRejectedValueOnce(conflict);

		await press('Approve 2');

		await until(() =>
			expect(text()).toContain(
				'The import stopped at chunk 1: The team changed while importing. Re-check the remaining rows. Rows before it were imported.'
			)
		);
		expect((await button('Cancel import')).disabled).toBe(false);
		send.mockClear();
		await press('Re-check and continue');

		await until(() => expect(dryRuns(send)).toHaveLength(1));
		await until(async () =>
			expect((await button(/^Approve/)).textContent?.trim()).toBe('Approve 2')
		);
		expect(commits(send)).toHaveLength(0);
	});

	it('Download rows not imported saves a CSV with the Error column', async () => {
		const { kind } = fakeKind();
		const { onDone } = render(kind);
		await reviewing(kind, ['a', 'bad-b', 'c']);
		await press('Approve 2');

		await until(() => expect(onDone).toHaveBeenCalledOnce());
		expect(text()).toContain('Not imported');
		expect(target.querySelector('a[href^="/team?import="]')?.textContent).toBe('Open the team');
		await press('Download rows not imported');

		expect(saveFile).toHaveBeenCalledOnce();
		const [blob, fileName] = vi.mocked(saveFile).mock.calls[0]!;
		expect(fileName).toBe('people-not-imported.csv');
		const csv = await blob.text();
		expect(csv).toContain('Row,Name,Boss,Tag,Error');
		expect(csv).toContain('bad-b');
		expect(csv).toContain('Name is not valid.');
	});
});
