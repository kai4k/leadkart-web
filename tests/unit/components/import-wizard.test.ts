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
	pastImportsList: () =>
		fakeInfiniteList({
			query: { isPending: false, isError: false, error: null },
			meta: undefined,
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

import { AuthError, ConflictError, NetworkError } from '#lib/api/api-errors.ts';
import { ImportWizard } from '#lib/features/imports/imports-screens.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import type {
	BulkImportBody,
	ChunkAnswer,
	PickerLike,
	SourceTable
} from '#lib/features/imports/types.ts';
import { saveFile } from '#lib/utils/save-file.ts';
import {
	deferred,
	fakeKind,
	HEADERS,
	judge,
	tableOf,
	type FakeRow
} from '../features/imports/fake-kind.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { openDialog, shown, until, settledAfter, drained } from '../helpers/wait.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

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
	component = mount(ImportWizard<FakeRow>, {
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
	await until(() =>
		expect(text()).toContain(`${people.length} ${people.length === 1 ? 'row' : 'rows'} ·`)
	);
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

	it('Columns asks which of two same-named columns is the field, and says why', async () => {
		const { kind } = fakeKind();
		render(kind);
		await pick({
			sheet: 'Sheet1',
			headers: ['Full name', 'Full name (2)'],
			rows: [['Asha', 'Asha Verma']],
			rowNumbers: [2]
		});
		const name = await selectLabelled('Name');
		expect(name.value).toBe('');
		expect(text()).toContain('Full name appears twice: choose its column');
		const said = document.getElementById(name.getAttribute('aria-describedby')!.split(' ')[0]!);
		expect(said?.textContent).toBe('Full name appears twice: choose its column');

		// a chosen column answers the question
		select(name, '1');
		flushSync();
		expect(text()).not.toContain('appears twice');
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

		await press(/, Edit name, row 4$/);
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
				'The import stopped at part 1: These records changed while importing. Check them and try again. Rows before it were imported.'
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

	describe('one import per flow', () => {
		const upload = () => until(() => expect(text()).toContain('Excel or CSV, up to 20,000 rows'));

		it('Discard starts a fresh import: back to Upload with the file focused, and a new import id', async () => {
			const { kind, send } = fakeKind();
			render(kind);
			await reviewing(kind, ['a', 'b']);
			const first = dryRuns(send)[0]!.import_id;

			await press('Cancel import');
			const dialog = await openDialog('Discard this import?');
			expect(dialog.textContent).toContain('Nothing has been saved.');
			[...dialog.querySelectorAll('button')]
				.find((b) => b.textContent?.trim() === 'Discard')!
				.click();
			flushSync();

			await upload();
			await until(() =>
				expect(document.activeElement?.textContent).toContain('Excel or CSV, up to 20,000 rows')
			);
			send.mockClear();
			await reviewing(kind, ['c']);
			expect(dryRuns(send)[0]!.import_id).not.toBe(first);
		});

		it('Import another file after Done starts a fresh import with a new import id', async () => {
			const { kind, send } = fakeKind();
			const { onDone } = render(kind);
			await reviewing(kind, ['a']);
			await press('Approve 1');
			await until(() => expect(onDone).toHaveBeenCalledOnce());
			const first = commits(send)[0]!.import_id;

			await press('Import another file');

			await upload();
			send.mockClear();
			await reviewing(kind, ['b']);
			expect(dryRuns(send)[0]!.import_id).not.toBe(first);
		});

		it('Cancel import is locked while a chunk is out and while it is unanswered; Try again resends it as it was', async () => {
			const { kind, send } = fakeKind();
			const { onDone } = render(kind);
			await reviewing(kind, ['a', 'b']);
			const chunk = deferred<ChunkAnswer>();
			send.mockImplementationOnce(() => chunk.promise);

			await press('Approve 2');
			await until(() => expect(text()).toContain('Importing…'));
			expect((await button('Cancel import')).disabled).toBe(true);

			chunk.reject(new NetworkError(new TypeError('Failed to fetch')));
			await until(() => expect(text()).toContain('Connection lost while importing.'));
			expect((await button('Cancel import')).disabled).toBe(true);

			await press('Try again');
			await until(() => expect(onDone).toHaveBeenCalledOnce());
			const [lost, again] = send.mock.calls.filter(([body]) => !body.dry_run);
			expect(again![1]).toBe(lost![1]);
			expect(again![0]).toBe(lost![0]);
		});
	});

	it('a value written as a target label is pre-selected, and the person may unmatch it', async () => {
		const { kind } = fakeKind();
		render(kind);
		await pick({
			sheet: 'Sheet1',
			headers: [...HEADERS],
			rows: [
				['a', '', ' tag ONE '],
				['b', '', 'Other']
			],
			rowNumbers: [2, 3]
		});

		const one = await selectLabelled('tag ONE');
		await until(() => expect(one.value).toBe('t1'));
		expect((await selectLabelled('Other')).value).toBe('');

		await settledAfter(() => select(one, ''));
		expect((await selectLabelled('tag ONE')).value).toBe('');
	});

	it('a list that loads after Values opens still pre-selects the value written as its label', async () => {
		const list = reactiveProps({ options: [] as Array<{ value: string; label: string }> });
		const { kind } = fakeKind();
		const late = {
			...kind,
			valueSets: kind.valueSets.map((set) => ({
				...set,
				target: { kind: 'options' as const, options: () => list.options }
			}))
		};
		render(late);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Tag one']] });

		const one = await selectLabelled('Tag one');
		await drained();
		expect(one.value).toBe('');

		list.options = [{ value: 't1', label: 'Tag one' }];
		await until(() => expect(one.value).toBe('t1'));
	});

	/** A list-backed tag set read from `list` as a query (the shape `QueryState` reads). */
	function listKind(list: {
		isPending: boolean;
		isError: boolean;
		error: unknown;
		data: Array<{ value: string; label: string }> | undefined;
		isFetching?: boolean;
		refetch?: () => unknown;
	}) {
		const { kind, send } = fakeKind();
		const listed = {
			...kind,
			valueSets: kind.valueSets.map((set) => ({
				...set,
				target: {
					kind: 'options' as const,
					options: () => list.data ?? [],
					query: list
				}
			}))
		};
		return { kind: listed, send };
	}
	const TAGS = [{ value: 't1', label: 'Tag one' }];

	it('a list still loading says so (the shared loading state), and Check rows waits for it', async () => {
		const list = reactiveProps({
			isPending: true,
			isError: false,
			error: null as unknown,
			data: undefined as typeof TAGS | undefined
		});
		const { kind, send } = listKind(list);
		render(kind);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Tag one']] });

		const check = await button('Check rows');
		expect(target.querySelector('[role="status"]')?.textContent).toContain('Loading tags');
		expect(check.disabled).toBe(true);
		check.click();
		flushSync();
		expect(dryRuns(send)).toHaveLength(0);

		list.data = TAGS;
		list.isPending = false;
		flushSync();
		await until(() => expect(check.disabled).toBe(false));
		const one = await selectLabelled('Tag one');
		await until(() => expect(one.value).toBe('t1'));
	});

	it('a list that failed with nothing loaded: the shared failure, Try again with its progress, Check rows waits', async () => {
		const list = reactiveProps({
			isPending: false,
			isError: true,
			error: new NetworkError(new TypeError('x')) as unknown,
			data: undefined as typeof TAGS | undefined,
			isFetching: false,
			refetch: (): void => {}
		});
		const refetch = vi.fn(() => (list.isFetching = true));
		list.refetch = refetch;
		const { kind, send } = listKind(list);
		render(kind);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Tag one']] });

		const check = await button('Check rows');
		expect(text()).toContain("Couldn't load tags");
		expect(check.disabled).toBe(true);
		await press('Try again');
		expect(refetch).toHaveBeenCalledOnce();
		expect((await button('Try again')).getAttribute('aria-busy')).toBe('true');

		list.data = TAGS;
		list.isError = false;
		list.error = null;
		list.isFetching = false;
		flushSync();
		await until(() => expect(check.disabled).toBe(false));
		expect(text()).not.toContain("Couldn't load");
		expect(dryRuns(send)).toHaveLength(0);
	});

	it('a background refetch that failed keeps the loaded list, and Check rows stays open', async () => {
		const list = reactiveProps({
			isPending: false,
			isError: true,
			error: new NetworkError(new TypeError('x')) as unknown,
			data: TAGS as typeof TAGS | undefined,
			refetch: vi.fn()
		});
		const { kind } = listKind(list);
		render(kind);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Tag one']] });

		const one = await selectLabelled('Tag one');
		expect(one.value).toBe('t1');
		expect((await button('Check rows')).disabled).toBe(false);
	});

	it('a refetch the person may no longer read hides the loaded list, and Check rows waits as the list shows', async () => {
		const list = reactiveProps({
			isPending: false,
			isError: false,
			error: null as unknown,
			data: TAGS as typeof TAGS | undefined,
			refetch: vi.fn()
		});
		const { kind } = listKind(list);
		render(kind);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Tag one']] });
		const check = await button('Check rows');
		expect(check.disabled).toBe(false);

		list.isError = true;
		list.error = new AuthError(403);
		flushSync();
		expect(text()).toContain('No access');
		expect(target.querySelector('select')).toBeNull();
		expect(check.disabled).toBe(true);
	});

	it('a list the person may not read says so with no Try again, and Check rows waits', async () => {
		const list = reactiveProps({
			isPending: false,
			isError: true,
			error: new AuthError(403, 'forbidden') as unknown,
			data: undefined as typeof TAGS | undefined,
			refetch: vi.fn()
		});
		const { kind } = listKind(list);
		render(kind);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Tag one']] });

		const check = await button('Check rows');
		expect(text()).toContain('No access');
		expect(
			[...target.querySelectorAll('button')].some((b) => b.textContent?.includes('Try again'))
		).toBe(false);
		expect(check.disabled).toBe(true);
	});

	it('a search still running holds Check rows (a pick may still change what a row sends)', async () => {
		const search = reactiveProps({ loading: false });
		const picker = {
			get options() {
				return [];
			},
			get loading() {
				return search.loading;
			},
			setQuery: () => {}
		} as unknown as PickerLike;
		const { kind } = fakeKind();
		const searchKind = {
			...kind,
			valueSets: kind.valueSets.map((set) => ({
				...set,
				target: { kind: 'search' as const, picker: () => picker }
			}))
		};
		render(searchKind);
		await pick({ ...tableOf(['a']), rows: [['a', '', 'Arjun']] });

		const check = await button('Check rows');
		expect(check.disabled).toBe(false);
		search.loading = true;
		flushSync();
		expect(check.disabled).toBe(true);
		search.loading = false;
		flushSync();
		expect(check.disabled).toBe(false);
	});

	it('rows a failed dry run left read Not checked, and Check rows sends them again', async () => {
		const failing = fakeKind();
		failing.send.mockRejectedValueOnce(new NetworkError(new TypeError('Failed to fetch')));
		render(failing.kind);
		await pick(tableOf(['a', 'b']));
		await press('Check rows');

		await until(() => expect(text()).toContain('Connection problem'));
		expect(text()).toContain('Not checked');
		expect(text()).not.toContain('Checking');

		await press('Check rows');
		await until(() => expect(text()).toContain('2 rows · 2 ready · 0 need a fix'));
	});
});
