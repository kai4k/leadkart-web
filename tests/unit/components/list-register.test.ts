import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import ListRegister from '#lib/components/data/ListRegister.svelte';
import {
	nextRegisterSort,
	registerTotals,
	type RegisterColumn
} from '#lib/components/data/register.ts';
import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
import type { InfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';

type Bill = { id: string; party: string; amount: number; city: string };

const COLUMNS: RegisterColumn<Bill>[] = [
	{ id: 'party', header: 'Party', cell: (b) => b.party, sortValue: 'party:asc' },
	{
		id: 'amount',
		header: 'Amount',
		cell: (b) => b.amount,
		align: 'end',
		money: true,
		total: true,
		sortValue: 'amount:desc'
	},
	{ id: 'city', header: 'City', cell: (b) => b.city }
];

const ROWS: Bill[] = [
	{ id: 'b1', party: 'Shree Medicos', amount: 150000, city: 'Indore' },
	{ id: 'b2', party: 'Apna Chemist', amount: 25050, city: 'Bhopal' }
];

function fakeSort(value = 'party:asc'): ListSort & { set: ReturnType<typeof vi.fn> } {
	const spec = {
		options: [
			{ value: 'party:asc', label: 'Party A to Z' },
			{ value: 'party:desc', label: 'Party Z to A' },
			{ value: 'amount:desc', label: 'Largest first' }
		]
	} as const;
	return {
		spec,
		value,
		label: '',
		set: vi.fn(),
		applied: vi.fn()
	} as ListSort & { set: ReturnType<typeof vi.fn> };
}

function fakeList(items: Bill[]): InfiniteList<Bill> {
	return {
		query: { isPending: false, isError: false, error: null, isFetching: false } as never,
		meta: undefined,
		sentinelRef: null,
		rootRef: null,
		items,
		state: 'ready' as never,
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		truncated: false
	};
}

describe('register helpers', () => {
	it('a header click on another column sets its offered sort; on the sorted one, its pair', () => {
		const spec = fakeSort().spec;
		expect(nextRegisterSort(COLUMNS[1]!, 'party:asc', spec)).toBe('amount:desc');
		expect(nextRegisterSort(COLUMNS[0]!, 'party:asc', spec)).toBe('party:desc');
		expect(nextRegisterSort(COLUMNS[0]!, 'party:desc', spec)).toBe('party:asc');
		// no pair offered: it stays
		expect(nextRegisterSort(COLUMNS[1]!, 'amount:desc', spec)).toBe('amount:desc');
		// a column with no offered sort sets nothing
		expect(nextRegisterSort(COLUMNS[2]!, 'party:asc', spec)).toBeNull();
	});

	it('totals add the shown rows of each total column', () => {
		expect(registerTotals(COLUMNS, ROWS)).toEqual({ amount: 175050 });
	});
});

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

function render(sort = fakeSort(), visibleColumns = ['party', 'amount', 'city']) {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(ListRegister<Bill>, {
		target,
		props: {
			list: fakeList(ROWS),
			columns: COLUMNS,
			sort,
			visibleColumns,
			onColumnsChange: vi.fn(),
			rowHref: (b: Bill) => `/payments/bills/${b.id}`,
			noun: 'bills'
		}
	});
	flushSync();
	return target;
}

describe('ListRegister', () => {
	it('ListRegister: totals are labelled as the shown rows', () => {
		const target = render();
		const foot = target.querySelector('tfoot')!;
		const text = foot.textContent!.replace(/\s+/g, ' ');
		expect(text).toContain('Shown rows: 2');
		expect(text).toContain('Total of shown rows');
		expect(text).toContain('₹1,750.50');
	});

	it('ListRegister: a header click sets the list sort', () => {
		const sort = fakeSort();
		const target = render(sort);
		const button = [...target.querySelectorAll<HTMLButtonElement>('thead button')].find((b) =>
			b.textContent?.includes('Amount')
		)!;
		button.click();
		expect(sort.set).toHaveBeenCalledWith('amount:desc');
	});

	it('ListRegister: a column with no offered sort is not sortable', () => {
		const target = render();
		const sortable = [...target.querySelectorAll('thead button')].map((b) => b.textContent?.trim());
		expect(sortable.some((t) => t?.includes('City'))).toBe(false);
		expect(sortable.some((t) => t?.includes('Party'))).toBe(true);
	});

	it('ListRegister: only the visible columns are drawn', () => {
		const target = render(fakeSort(), ['party', 'amount']);
		const heads = [...target.querySelectorAll('thead th')].map((h) => h.textContent?.trim());
		expect(heads.join('|')).not.toContain('City');
	});
});
