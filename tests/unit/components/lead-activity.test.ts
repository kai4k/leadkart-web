/**
 * The tabs under a lead (RW2-I7, RW2-M4): every list there has its failed state (a line and "Try again"), not a blank
 * heading, and the Tasks tab is offered to everyone but an operator in a company (Go 403s the task list there).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const held = vi.hoisted(() => ({ set: new Set<string>(), inCompany: false }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' },
		get inTenantContext() {
			return held.inCompany;
		}
	}
}));

const at = vi.hoisted(() => ({ url: new URL('http://localhost/leads/all/x') }));
vi.mock('$app/state', () => ({
	page: {
		get url() {
			return at.url;
		}
	}
}));

type Kind =
	| 'calls'
	| 'notes'
	| 'reminders'
	| 'closedReminders'
	| 'reminderAssignments'
	| 'tasks'
	| 'assignments'
	| 'record';
const lists = vi.hoisted(() => ({
	state: {} as Record<string, 'pending' | 'error' | 'empty' | 'ready'>,
	active: {} as Record<string, () => boolean>,
	items: {} as Record<string, unknown[]>,
	searching: {} as Record<string, boolean>
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	leadList: (kind: Kind, _id: () => string, active: () => boolean = () => true) => {
		lists.active[kind] = active;
		return fakeInfiniteList({
			get items() {
				return lists.items[kind] ?? [];
			},
			get state() {
				return lists.state[kind] ?? 'empty';
			},
			get hasNextPage() {
				return lists.searching[kind] ?? false;
			},
			get searching() {
				return lists.searching[kind] ?? false;
			},
			isFetchingNextPage: false,
			truncated: false,
			query: { error: new Error('boom'), refetch: () => {} }
		});
	},
	reminderMutation: () => ({ isPending: false, mutate: () => {}, mutateAsync: async () => {} })
}));
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: () => ({ data: new Map() }),
	attributionName: (_m: Map<string, unknown>, id: string) => id
}));

import LeadActivity from '#lib/features/leads/components/LeadActivity.svelte';
import { P } from '#lib/features/auth/permissions.ts';
import { fakeLeadNote } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	held.set = new Set([P.crmLeadsRead]);
	held.inCompany = false;
	lists.state = {};
	lists.items = {};
	lists.searching = {};
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

function render(tab: string, canManage = false) {
	at.url = new URL(`http://localhost/leads/all/x?tab=${tab}`);
	component = mount(LeadActivity, {
		target,
		props: {
			leadId: 'x',
			canManage,
			canLogCall: false,
			canRemind: false,
			onLogCall: () => {},
			onSetReminder: () => {}
		}
	});
	flushSync();
}
const triggers = () =>
	[...target.querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim());

describe('the reminders tab', () => {
	it('a closed list that failed says so and offers a retry', () => {
		lists.state = { reminders: 'empty', closedReminders: 'error' };
		render('reminders');
		const closed = target.querySelector('[data-testid="closed-reminders"]')!;
		expect(closed.querySelector('[role="alert"]')).not.toBeNull();
		expect(closed.textContent).toMatch(/try again/i);
	});

	it('a pending list that failed says so too', () => {
		lists.state = { reminders: 'error', closedReminders: 'empty' };
		render('reminders');
		const pending = target.querySelector('[data-testid="pending-reminders"]')!;
		expect(pending.querySelector('[role="alert"]')).not.toBeNull();
	});
});

describe('the tasks tab', () => {
	it('is not offered, and the task list is not read, by an operator inside a company', () => {
		held.inCompany = true;
		render('tasks');
		expect(triggers()).not.toContain('Tasks');
		expect(lists.active.tasks()).toBe(false);
	});

	it('is offered and read with no task permission, and its failure says so', () => {
		lists.state = { tasks: 'error' };
		render('tasks');
		expect(triggers()).toContain('Tasks');
		expect(lists.active.tasks()).toBe(true);
		expect(target.querySelector('[role="alert"]')).not.toBeNull();
	});

	it('an empty first page with more to come is searching, not "No open tasks" (Go §5bu)', () => {
		lists.state = { tasks: 'ready' };
		lists.searching = { tasks: true };
		render('tasks');
		expect(target.textContent).not.toContain('No open tasks');
		expect(target.textContent).toMatch(/searching/i);
	});

	it('names a task state in words', () => {
		lists.state = { tasks: 'ready' };
		lists.items = {
			tasks: [
				{
					id: 't1',
					title: 'Call back',
					state: 'in_progress',
					assigned_to_membership_id: 'me',
					due_at: '2026-11-28T04:30:00Z'
				}
			]
		};
		render('tasks');
		expect(target.querySelector('[data-testid="lead-tasks"]')?.textContent).toContain(
			'In progress'
		);
	});
});

describe('the notes tab', () => {
	const MEMBER = '00000000-0000-4000-8000-000000000007';
	const IMPORTER = '00000000-0000-4000-8000-000000000009';
	const buttons = () => [...target.querySelectorAll('button:not([role="tab"])')];

	it('shows each note with its author, the workbook name winning over the importer', () => {
		lists.state = { notes: 'ready' };
		lists.items = {
			notes: [
				fakeLeadNote({ body: 'Wants a price list', created_by_membership_id: MEMBER }),
				fakeLeadNote({
					body: 'From the old sheet',
					created_by_membership_id: IMPORTER,
					by_name: 'Ravi'
				})
			]
		};
		render('notes');
		const shown = target.querySelector('[data-testid="lead-notes"]')!.textContent;
		expect(shown).toMatch(
			new RegExp(`${MEMBER}.*Wants a price list.*Ravi.*From the old sheet`, 's')
		);
		expect(shown).not.toContain(IMPORTER);
		expect(buttons()).toHaveLength(0);
	});

	it('offers only "Add note" to a manager: no edit, no delete', () => {
		render('notes', true);
		expect(buttons().map((b) => b.textContent?.trim())).toEqual(['Add note']);
	});

	it('is not read until it is open', () => {
		render('activity');
		expect(lists.active.notes()).toBe(false);
	});
});
