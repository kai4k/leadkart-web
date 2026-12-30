/**
 * The Targets report: the tree of the caller's scope (this month or the quarter) as rows with a meter each, the open
 * member beside it (page state, never the address), "Set targets" only for a caller who may manage targets, and the
 * states of the read (loading, empty, failed).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	board: {
		isPending: false,
		isError: false,
		error: null as unknown,
		data: undefined as unknown,
		refetch: () => {}
	},
	range: undefined as unknown,
	permissions: [] as string[],
	goto: undefined as unknown as ReturnType<typeof vi.fn>
}));

vi.mock('#lib/features/saved-views/index.ts', async () => ({
	SavedViewsMenu: (await import('../../stubs/Empty.svelte')).default
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../../helpers/reactive-page.svelte.ts');
	return { page: createReactiveUrlPage(new URL('http://localhost/reports/targets/month')) };
});
vi.mock('$app/navigation', async (importOriginal) => {
	h.goto = vi.fn(() => Promise.resolve());
	return { ...(await importOriginal<Record<string, unknown>>()), goto: h.goto };
});
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
vi.mock('#lib/features/auth/index.ts', () => ({
	session: {
		get capabilities() {
			return { effective_permissions: h.permissions };
		}
	}
}));
vi.mock('#lib/features/users/index.ts', () => ({ nameMemberFilters: () => {} }));
const queries = vi.hoisted(() => ({
	targetsBoardQuery: (getRange: () => unknown) => {
		h.range = getRange();
		return h.board;
	},
	targetHistoryQuery: () => ({ data: undefined })
}));
vi.mock('#lib/features/targets/queries.ts', () => queries);
vi.mock('#lib/features/targets/queries', () => queries);
vi.mock('#lib/features/targets/components/SetTargetsGrid.svelte', async () => ({
	default: (await import('../../stubs/Empty.svelte')).default
}));

import { createListState } from '#lib/hooks/index.ts';
import { TARGETS_LIST } from '#lib/features/targets/list-config.ts';
import MemberFieldStub from '../../stubs/MemberFieldStub.svelte';
import { page } from '$app/state';
import TargetsApp from '#lib/features/targets/components/TargetsApp.svelte';
import { SalesTargetNode, SalesTargetsResponse } from '#lib/api/generated/index.ts';
import { ApiError, AuthError } from '#lib/api/api-errors.ts';
import { calendarAt, quarterOf } from '#lib/features/targets/view-models.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { fake } from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const node = (over: Record<string, unknown>) =>
	fake(SalesTargetNode, { products: [], active: true, version: 0, ...over });
const boardOf = (nodes: unknown[], basis: 'billed' | 'booked' = 'billed') =>
	fake(SalesTargetsResponse, { basis, nodes: nodes as never[] });

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	h.board = { isPending: false, isError: false, error: null, data: undefined, refetch: () => {} };
	h.range = undefined;
	h.permissions = [P.ordersOrdersRead];
	h.goto?.mockClear();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});
const open = (view: 'month' | 'quarter' | 'set' = 'month') => {
	component = mount(TargetsApp as never, { target, props: { view } });
	flushSync();
};
const text = () => target.textContent ?? '';
const now = calendarAt(new Date());

describe('the range each view reads', () => {
	it('this month is the company month; the quarter is its financial-year quarter', () => {
		open('month');
		expect(h.range).toEqual({ from: now.thisMonth, to: now.thisMonth });
		unmount(component!);
		open('quarter');
		const { from, to } = quarterOf(now.thisMonth);
		expect(h.range).toEqual({ from, to });
	});

	it('Set targets reads no tree (the grid reads its own month)', () => {
		open('set');
		expect(h.range).toBeNull();
	});
});

describe('the tree', () => {
	const rows = () => [
		node({
			membership_id: U(1),
			name: 'Priya Nair',
			depth: 0,
			team_target_paise: 10_000_000,
			team_achieved_paise: 5_000_000
		}),
		node({
			membership_id: U(2),
			name: 'Ravi Kumar',
			depth: 1,
			team_target_paise: null,
			team_achieved_paise: 300
		})
	];

	it('a row per member: percent and amount to go, a meter only where a target exists', () => {
		h.board.data = boardOf(rows());
		open();
		const first = target.querySelector(`[data-testid="target-row-${U(1)}"]`)!;
		expect(first.textContent).toContain('Priya Nair');
		expect(first.textContent).toContain('50%');
		expect(first.textContent).toContain('to go');
		expect(first.querySelector('[role="meter"]')).not.toBeNull();
		const second = target.querySelector(`[data-testid="target-row-${U(2)}"]`)!;
		expect(second.textContent).toContain('No target set');
		expect(second.querySelector('[role="meter"]')).toBeNull();
	});

	it('a row is indented by its depth in the reporting tree', () => {
		h.board.data = boardOf(rows());
		open();
		const indent = (id: string) =>
			target
				.querySelector<HTMLElement>(`[data-testid="target-row-${id}"] .tree-level`)!
				.style.getPropertyValue('--depth');
		expect(indent(U(1))).toBe('0');
		expect(indent(U(2))).toBe('1');
	});

	it('names the basis the numbers are counted on', () => {
		h.board.data = boardOf(rows(), 'booked');
		open();
		expect(text()).toContain('Orders booked');
	});

	it('a click on a row opens that member as page state, not in the address', () => {
		h.board.data = boardOf(rows());
		open();
		target
			.querySelector<HTMLElement>(
				`[data-testid="target-row-${U(2)}"] button, [data-testid="target-row-${U(2)}"] a`
			)!
			.click();
		flushSync();
		expect(h.goto).toHaveBeenCalledTimes(1);
		const [url, options] = h.goto.mock.calls[0] as [string, { state: { pane: { id: string } } }];
		expect(url).not.toContain(U(2));
		expect(options.state.pane.id).toBe(U(2));
	});

	it('before a member is picked, the detail pane asks for one', () => {
		h.board.data = boardOf(rows());
		open();
		expect(text()).toContain('Pick a member');
	});
});

describe('the states of the read', () => {
	it('no members is the empty state', () => {
		h.board.data = boardOf([]);
		open();
		expect(text()).toContain('No targets yet');
	});

	it('loading says so', () => {
		h.board.isPending = true;
		open();
		expect(text()).toContain('Loading');
	});

	it('a failed read says it and offers a retry', () => {
		h.board.isError = true;
		h.board.error = new ApiError(500);
		open();
		expect(text()).toContain('Try again');
	});

	it('a read the caller may not make is not retried', () => {
		h.board.isError = true;
		h.board.error = new AuthError(403);
		open();
		expect(text()).not.toContain('Try again');
	});
});

describe('the section nav', () => {
	const labels = () =>
		[...target.querySelectorAll('nav[aria-label="Targets views"] a')].map((a) =>
			a.textContent?.trim()
		);

	it('offers this month, the quarter and the activity targets', () => {
		open();
		expect(labels()).toEqual(['This month', 'Quarter', 'Activity targets']);
	});

	it('offers Set targets only to a caller who manages targets', () => {
		h.permissions = [P.ordersOrdersRead, P.ordersTargetsManage];
		open();
		expect(labels()).toEqual(['This month', 'Quarter', 'Set targets', 'Activity targets']);
	});
});

describe('Set targets', () => {
	it('shows the grid and no detail pane', () => {
		h.permissions = [P.ordersOrdersRead, P.ordersTargetsManage];
		open('set');
		expect(target.querySelector('[data-testid="targets-list"]')).toBeNull();
		expect(text()).not.toContain('Pick a member');
	});
});

describe('the toolbar over the tree', () => {
	const team = () => [
		node({ membership_id: U(1), name: 'Priya Nair', depth: 0 }),
		node({ membership_id: U(2), name: 'Ravi Kumar', depth: 1 })
	];
	afterEach(() => {
		page.url = new URL('http://localhost/reports/targets/month');
	});
	const mountWithList = () => {
		const listState = createListState(TARGETS_LIST);
		component = mount(TargetsApp as never, {
			target,
			props: { view: 'month', listState, memberField: MemberFieldStub }
		});
		flushSync();
		return listState;
	};
	const teamControl = () => {
		[...target.querySelectorAll('button')]
			.find((b) => b.textContent?.trim().startsWith('Filters'))!
			.click();
		flushSync();
		return document.querySelector('[data-testid="member-field"]') !== null;
	};
	const announced = () =>
		[...target.querySelectorAll('[role="status"]')].map((s) => s.textContent?.trim()).join('');

	it('offers the team filter to a caller with someone under them, and not otherwise', () => {
		h.board.data = boardOf(team());
		mountWithList();
		expect(teamControl()).toBe(true);
		unmount(component!);
		target.innerHTML = '';
		document.body.querySelectorAll('[data-slot]').forEach((e) => e.remove());
		h.board.data = boardOf([team()[0]]);
		mountWithList();
		expect(teamControl()).toBe(false);
	});

	it('says why a picked member outside the tree shows nothing', () => {
		h.board.data = boardOf(team());
		const list = mountWithList();
		list.page!.set('team', U(9));
		flushSync();
		expect(text()).toContain('not in your targets tree');
		expect(announced()).toContain('not in your targets tree');
	});

	it('announces a filtered-empty list, and nothing while rows show', () => {
		h.board.data = boardOf(team());
		const list = mountWithList();
		expect(announced()).toBe('');
		list.search.value = 'zzz';
		flushSync();
		expect(announced()).toBe('No targets match these filters');
	});

	it('the month and quarter links keep the band and the sort', () => {
		page.url = new URL('http://localhost/reports/targets/month?band=above&sort=name%3Aasc');
		h.permissions = [P.ordersOrdersRead, P.ordersTargetsManage];
		open();
		const hrefs = [...target.querySelectorAll('nav[aria-label="Targets views"] a')].map((a) =>
			a.getAttribute('href')
		);
		expect(hrefs).toEqual([
			'/reports/targets/month?band=above&sort=name%3Aasc',
			'/reports/targets/quarter?band=above&sort=name%3Aasc',
			'/reports/targets/set',
			'/reports/activity-targets'
		]);
	});
});
