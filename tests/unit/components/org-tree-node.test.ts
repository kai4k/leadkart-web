/**
 * OrgTreeNode: the lazy tree. A member's reports are asked for only when the member is expanded; "Show more" pages
 * Go's next page; an empty leavers level renders nothing; a level that failed offers to try again; a member opens
 * through `onOpen` (RW3-M10).
 */
import type { InfiniteListState } from '#lib/hooks/use-infinite-list.svelte.ts';
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Level = { status: string; filters: Record<string, string | undefined> };
const h = vi.hoisted(() => ({
	asked: [] as Level[],
	levels: new Map<string, { items: unknown[]; state: InfiniteListState; hasNextPage: boolean }>(),
	nextPage: vi.fn(),
	refetch: vi.fn()
}));
const keyOf = (l: Level) => JSON.stringify(l.filters);

vi.mock('#lib/features/users/queries.ts', () => ({
	membersList: (getParams: () => Level) => {
		const params = getParams();
		h.asked.push(params);
		const level = () =>
			h.levels.get(keyOf(params)) ?? { items: [], state: 'empty', hasNextPage: false };
		return fakeInfiniteList({
			query: { error: new Error('down'), fetchNextPage: h.nextPage, refetch: h.refetch },
			get items() {
				return level().items;
			},
			get state(): InfiniteListState {
				return level().state;
			},
			error: null,
			isFetching: false,
			isFetchingNextPage: false,
			get hasNextPage() {
				return level().hasNextPage;
			},
			truncated: false
		});
	},
	memberNamesQuery: () => ({ data: new Map() })
}));

import OrgTreeNode from '#lib/features/users/components/OrgTreeNode.svelte';
import { fakeMember } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`;
const person = (n: number, first: string, last: string) =>
	fakeMember(
		{
			membership_id: U(n),
			email: `${first.toLowerCase()}@acme.test`,
			first_name: first,
			last_name: last,
			status: 'active',
			role_ids: []
		},
		{ include: [] }
	);
const BOSS = person(1, 'Bina', 'Boss');
const REP = person(2, 'Sana', 'Shah');

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let onOpen: ReturnType<typeof vi.fn<(membershipId: string) => void>>;
function render(
	level: ComponentProps<typeof OrgTreeNode>['level'],
	empty: string | null = 'Nobody here.'
) {
	onOpen = vi.fn<(membershipId: string) => void>();
	component = mount(OrgTreeNode, {
		target,
		props: { level, openId: null, onOpen, empty }
	});
	flushSync();
}

beforeEach(() => {
	h.asked = [];
	h.levels = new Map([
		[
			keyOf({ status: 'active', filters: { manager: 'none' } }),
			{ items: [BOSS], state: 'ready', hasNextPage: false }
		],
		[
			keyOf({ status: 'active', filters: { reports_to: BOSS.membership_id } }),
			{ items: [REP], state: 'ready', hasNextPage: false }
		]
	]);
	h.nextPage.mockClear();
	h.refetch.mockClear();
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

const button = (name: RegExp) =>
	[...target.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
		name.test(b.getAttribute('aria-label') ?? b.textContent ?? '')
	);

describe('OrgTreeNode', () => {
	it("asks for a member's reports only when the member is expanded", () => {
		render({ kind: 'roots' });
		expect(h.asked.some((l) => l.filters.reports_to === BOSS.membership_id)).toBe(false);
		expect(target.textContent).not.toContain('Sana Shah');
		button(/Show the reports of Bina Boss/)!.click();
		flushSync();
		expect(h.asked.some((l) => l.filters.reports_to === BOSS.membership_id)).toBe(true);
		expect(target.textContent).toContain('Sana Shah');
		expect(button(/Hide the reports of Bina Boss/)?.getAttribute('aria-expanded')).toBe('true');
	});

	it('a member opens through onOpen', () => {
		render({ kind: 'roots' });
		target.querySelector<HTMLButtonElement>('[data-slot="list-row"] button')!.click();
		expect(onOpen).toHaveBeenCalledWith(BOSS.membership_id);
	});

	it("'Show more' pages Go's next page of the level", () => {
		h.levels.set(keyOf({ status: 'active', filters: { manager: 'none' } }), {
			items: [BOSS],
			state: 'ready',
			hasNextPage: true
		});
		render({ kind: 'roots' });
		button(/Show more/)!.click();
		expect(h.nextPage).toHaveBeenCalledTimes(1);
	});

	it('an empty leavers level renders nothing at all', () => {
		render({ kind: 'leavers' }, null);
		expect(target.textContent?.trim()).toBe('');
	});

	it('a level that failed says so and offers to try again', () => {
		h.levels.set(keyOf({ status: 'active', filters: { manager: 'none' } }), {
			items: [],
			state: 'error',
			hasNextPage: false
		});
		render({ kind: 'roots' });
		expect(target.textContent).toContain("Couldn't load members");
		button(/Try again/)!.click();
		expect(h.refetch).toHaveBeenCalledTimes(1);
	});
});
