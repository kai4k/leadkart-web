/**
 * ADR 0076 L12: the member's reporting-line history, newest first. Ids read as names from one
 * `GET /users/names` call; a change by LeadKart support says "LeadKart support" and never an operator.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	history: undefined as unknown,
	names: undefined as unknown,
	state: { isPending: false, isError: false, error: null as unknown }
}));
vi.mock('#lib/features/users/queries.ts', () => ({
	reportingHistoryList: () =>
		fakeInfiniteList({
			get items() {
				return (h.history as { items: unknown[] } | undefined)?.items ?? [];
			},
			get state() {
				const n = ((h.history as { items: unknown[] } | undefined)?.items ?? []).length;
				return h.state.isPending
					? 'pending'
					: h.state.isError
						? 'error'
						: n === 0
							? 'empty'
							: 'ready';
			},
			hasNextPage: false,
			isFetchingNextPage: false,
			truncated: false,
			get query() {
				return { error: h.state.error };
			}
		}),
	memberNamesQuery: () => ({
		get data() {
			return h.names;
		}
	})
}));
import ReportingHistory from '#lib/features/users/components/ReportingHistory.svelte';
import { fake } from '../../support/fake/vitest.ts';
import { ReportingChangeDto } from '../../../src/lib/api/generated/openapi-zod.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});
function open() {
	h.state = { isPending: false, isError: false, error: null };
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ReportingHistory, { target, props: { membershipId: U(1) } });
	flushSync();
}

describe('ReportingHistory', () => {
	it('lists each change with who made it and why; support is never an operator name', () => {
		h.history = {
			items: [
				fake(ReportingChangeDto, {
					id: U(10),
					manager_id: U(2),
					previous_manager_id: U(3),
					changed_by: U(4),
					by_support: false,
					reason: 'Reorg',
					batch_id: U(50)
				}),
				fake(ReportingChangeDto, { id: U(11), manager_id: U(2), by_support: true })
			],
			has_more: false
		};
		h.names = new Map([
			[U(2), { id: U(2), display_name: 'New Boss', status: 'active' }],
			[U(3), { id: U(3), display_name: 'Old Boss', status: 'left' }],
			[U(4), { id: U(4), display_name: 'HR Hina', status: 'active' }]
		]);
		open();
		const text = document.body.textContent ?? '';
		expect(text).toContain('Moved from Old Boss (left) to New Boss');
		expect(text).toContain('By HR Hina');
		expect(text).toContain('Reorg');
		expect(text).toContain('part of a bulk move');
		expect(text).toContain('Reports to New Boss');
		expect(text).toContain('By LeadKart support');
	});

	it("adds no outer margin of its own: the caller's gap spaces it (RW3-M11)", () => {
		h.history = { items: [], has_more: false };
		h.names = undefined;
		open();
		const card = target.firstElementChild as HTMLElement;
		expect(card.className).not.toMatch(/(^|\s)m[tbsey]?-\d/);
	});

	it('a member whose line never changed gets a plain empty state', () => {
		h.history = { items: [], has_more: false };
		h.names = undefined;
		open();
		expect(document.body.textContent).toContain('No changes yet');
	});

	it('names that did not resolve never show a raw id', () => {
		h.history = {
			items: [
				fake(ReportingChangeDto, {
					id: U(12),
					manager_id: U(9),
					by_support: false,
					changed_by: U(8)
				})
			],
			has_more: false
		};
		h.names = undefined;
		open();
		expect(document.body.textContent).not.toContain(U(9));
		expect(document.body.textContent).toContain('Unknown member');
	});
});
