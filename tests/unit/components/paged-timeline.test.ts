/**
 * PagedTimeline draws any keyset-paged history (lead assignments, calls, reminder moves, task moves). With the real
 * mappers: a member who left reads "(left)", an id Go did not resolve is "Unknown member", never a raw id.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import PagedTimeline from '#lib/components/data/PagedTimeline.svelte';
import { attributionName } from '#lib/features/users/view-models-lifecycle.ts';
import { assignmentEntry, type AssignmentRow } from '#lib/utils/timeline-entry.ts';
import { fake } from '../../support/fake/vitest.ts';
import { LeadAssignmentDto } from '../../../src/lib/api/generated/openapi-zod.ts';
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

const row = (over: Partial<AssignmentRow> = {}): AssignmentRow =>
	fake(LeadAssignmentDto, {
		id: U(1),
		previous_assignee_membership_id: U(10),
		assignee_membership_id: U(11),
		assigned_by_membership_id: U(12),
		reason: 'Ravi left',
		assigned_at: '2026-11-25T09:00:00Z',
		...over
	});
const names: Parameters<typeof attributionName>[0] = new Map([
	[U(10), { id: U(10), display_name: 'Ravi Kumar', status: 'left' }],
	[U(11), { id: U(11), display_name: 'Asha Rao', status: 'active' }],
	[U(12), { id: U(12), display_name: 'Bina Boss', status: 'active' }]
]);

function render(
	state: 'pending' | 'error' | 'empty' | 'ready',
	items: AssignmentRow[],
	lookup: Parameters<typeof attributionName>[0] = names
) {
	target = document.body.appendChild(document.createElement('div'));
	const list = fakeInfiniteList({
		items,
		state,
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false,
		query: { error: state === 'error' ? new Error('boom') : null }
	});
	component = mount(PagedTimeline, {
		target,
		props: {
			list,
			toEntry: (r: unknown) =>
				assignmentEntry(r as AssignmentRow, (id) => attributionName(lookup, id)),
			icon: undefined,
			noun: "this lead's history",
			emptyTitle: 'No reassignments',
			emptyDescription: 'Only the original owner.',
			testId: 'timeline'
		}
	});
	flushSync();
	return target.textContent?.replace(/\s+/g, ' ') ?? '';
}

describe('PagedTimeline', () => {
	it('shows who it moved from and to and who did it, by name', () => {
		const text = render('ready', [row()]);
		expect(text).toContain('Reassigned · Ravi Kumar (left) → Asha Rao');
		expect(text).toContain('By Bina Boss');
		expect(text).toContain('Ravi left');
	});

	it('an id Go did not resolve is "Unknown member", never the raw id', () => {
		const text = render('ready', [row()], new Map());
		expect(text).toContain('Unknown member');
		expect(text).not.toContain(U(10).slice(-8));
	});

	it('the first assignment has no "from"', () => {
		const text = render('ready', [row({ previous_assignee_membership_id: undefined })]);
		expect(text).toContain('Assigned · Asha Rao');
		expect(text).not.toContain('→');
	});

	it('says so when empty, and shows an error line instead of a blank list', () => {
		expect(render('empty', [])).toContain('No reassignments');
		unmount(component!);
		component = undefined;
		expect(render('error', []).length).toBeGreaterThan(0);
	});
});

vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
