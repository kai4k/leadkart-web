/**
 * The import wizard with a kind that lands row by row (the workbook kinds, ADR 0081): Review says how each row lands
 * and that rows to fix go to the Import inbox; Approve sends them too; Done counts the contract's four states and
 * links the inbox and "Complete your data".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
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

import { ImportWizard } from '#lib/features/imports/imports-screens.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { keyedTable, perRowKind, type KeyedRow } from '../features/imports/fake-kind.ts';
import { INBOX_PATHS } from '#lib/features/imports/inbox/paths.ts';
import { COMPLETE_YOUR_DATA } from '#lib/features/imports/workbook/workbook-pages.ts';
import { until } from '../helpers/wait.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.qc = new QueryClient();
	vi.mocked(readSpreadsheet).mockReset();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const text = () => target.textContent ?? '';
const button = (name: RegExp) =>
	until(() => {
		const found = [...target.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
			name.test(b.textContent?.trim() ?? '')
		);
		if (!found) throw new Error(`no button ${String(name)}`);
		return found;
	});
const link = (name: string) =>
	[...target.querySelectorAll<HTMLAnchorElement>('a')].find((a) => a.textContent?.trim() === name);

async function reviewing() {
	const { kind, send } = perRowKind();
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ImportWizard<KeyedRow>, {
		target,
		props: { kind, back: { href: '/people', label: 'People' } }
	});
	flushSync();
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(
		keyedTable([
			['k1', 'Asha'],
			['k2', 'gap Ravi'],
			['k3', 'old Meera'],
			['k4', 'bad Arjun']
		])
	);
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
	await until(() => expect(text()).toContain('4 rows · 3 ready · 1 needs a fix'));
	return { send };
}

describe('ImportWizard, a per-row kind', () => {
	it('Review says how each row lands and where the rows to fix go; Approve sends every row', async () => {
		await reviewing();
		expect(text()).toContain('Incomplete');
		expect(text()).toContain('Missing: Mobile.');
		expect(text()).toContain('Already there');
		const approve = await button(/^Approve/);
		expect(approve.textContent?.trim()).toBe('Approve 4');
		// where the rows to fix go is said beside Approve, and is its description
		const said = document.getElementById(approve.getAttribute('aria-describedby') ?? '');
		expect(said?.textContent?.trim()).toBe('Rows to fix go to the Import inbox.');
	});

	it("Review shows each row's result right after its number: a workbook sheet is wide", async () => {
		await reviewing();
		const headers = [...target.querySelectorAll('thead th')].map((th) => th.textContent?.trim());
		expect(headers.slice(0, 2)).toEqual(['Row', 'Result']);
	});

	it('Done counts the four states and links the inbox and Complete your data', async () => {
		const { send } = await reviewing();
		const approve = await button(/^Approve/);
		await until(() => expect(approve.disabled).toBe(false));
		approve.click();
		flushSync();
		await until(() => expect(text()).toContain('To fix'));
		expect(send.mock.calls.filter(([body]) => !body.dry_run)[0]![0].rows).toHaveLength(4);
		const card = (label: string) =>
			[...target.querySelectorAll('[data-slot="stat-card"], article, section')]
				.map((el) => el.textContent ?? '')
				.find((t) => t.includes(label));
		expect(card('Created')).toBeDefined();
		expect(text()).toContain('Already there');
		expect(link('Open the Purchase Import inbox')?.getAttribute('href')).toBe(
			INBOX_PATHS.purchase()
		);
		expect(link('Complete your data')?.getAttribute('href')).toBe(COMPLETE_YOUR_DATA);
	});
});
