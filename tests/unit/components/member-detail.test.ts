/**
 * MemberDetail: the member's pane. It never reads the whole company (its pickers search the directory); the Hand over
 * tab is offered only for a leaver, in the company's own app, to a caller who may hand work over; "Move reports"
 * only with reports; each footer action by its permission, and no footer at all when none is offered; a direct
 * report opens through `onOpen` (RW3-M10, RW3-M1, RW3-M11).
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	member: undefined as unknown as Record<string, unknown>,
	reports: [] as unknown[],
	held: [] as string[],
	rosterAsked: false
}));

vi.mock('#lib/features/users/queries.ts', () => ({
	userDetailQuery: () => ({
		get data() {
			return h.member;
		},
		isPending: false,
		isError: false,
		error: null
	}),
	directReportsQuery: () => ({
		get data() {
			return h.reports;
		},
		isPending: false,
		isSuccess: true
	}),
	memberNamesQuery: () => ({ data: new Map() }),
	usersListQuery: () => {
		h.rosterAsked = true;
		return { data: [] };
	},
	reactivateUserMutation: () => ({ isPending: false, mutate: vi.fn() }),
	removeManagerMutation: () => ({ isPending: false, mutate: vi.fn() }),
	retryHandoverMutation: () => ({ isPending: false, mutate: vi.fn() })
}));
vi.mock('#lib/features/roles/index.ts', () => ({
	rolesListQuery: () => ({ data: { roles: [] } })
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { userStatus, displayName } = await import('#lib/features/auth/view-models.ts');
	const { ACTION } = await import('#lib/features/auth/permissions.ts');
	return {
		userStatus,
		displayName,
		ACTION,
		session: { canAny: (...perms: string[]) => perms.some((p) => h.held.includes(p)) }
	};
});
const empty = vi.hoisted(() => async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/components/DeactivateUserDialog.svelte', empty);
vi.mock('#lib/features/users/components/ManagerSelectorDrawer.svelte', empty);
vi.mock('#lib/features/users/components/PermissionOverridesPanel.svelte', empty);
vi.mock('#lib/features/users/components/ReportingHistory.svelte', empty);
vi.mock('#lib/features/users/components/RoleAssignmentDrawer.svelte', empty);
vi.mock('#lib/features/users/components/TransferReportsDialog.svelte', empty);

import { ACTION } from '#lib/features/auth/permissions.ts';
import MemberDetail from '#lib/features/users/components/MemberDetail.svelte';
import { fakeMember } from '../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const member = (over: Record<string, unknown> = {}) =>
	fakeMember(
		{
			membership_id: U(1),
			email: 'ravi@sunrisepharma.in',
			first_name: 'Ravi',
			last_name: 'Kumar',
			status: 'active',
			role_ids: [],
			...over
		},
		{ include: [] }
	);
const handover = createRawSnippet(() => ({ render: () => '<p>handover panels</p>' }));

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let onOpen: ReturnType<typeof vi.fn>;

function open(props: Record<string, unknown> = {}): Promise<void> {
	if (component) unmount(component);
	onOpen = vi.fn();
	component = mount(MemberDetail, {
		target,
		props: { id: U(1), onOpen, handover, ...props } as never
	});
	flushSync();
	return Promise.resolve();
}
const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent?.trim());
const footer = () =>
	document.querySelector('[data-testid="member-detail"] [data-slot="action-footer"]');
const tab = (name: string) =>
	[...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent?.trim() === name);

beforeEach(() => {
	h.member = member();
	h.reports = [];
	h.held = [];
	h.rosterAsked = false;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('MemberDetail', () => {
	it('never reads the whole company, not even when the manager picker opens (RW3-M4)', async () => {
		h.held = [...ACTION.userUpdate];
		await open();
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Assign manager')!
			.click();
		flushSync();
		// the pickers search the directory (`GET /users?q=`) as the person types
		expect(h.rosterAsked).toBe(false);
		// and the users feature keeps no whole-company read: every `listAllUsers` names its filter
		const queries = readFileSync('src/lib/features/users/queries.ts', 'utf8');
		expect(queries).not.toMatch(/listAllUsers\(\s*\w+,\s*signal\s*\)/);
		expect(queries).not.toContain('usersListQuery');
	});

	it('a caller who may only read sees no footer bar at all (RW3-M1)', async () => {
		h.member = member({ status: 'inactive' });
		await open();
		expect(footer()).toBeNull();
	});

	it('offers Deactivate to an active member only with its permission', async () => {
		await open();
		expect(buttons()).not.toContain('Deactivate');
		h.held = [...ACTION.userDeactivate];
		await open();
		expect(buttons()).toContain('Deactivate');
	});

	it('offers Reactivate for a leaver only with its permission', async () => {
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.userReactivate];
		await open();
		expect(buttons()).toContain('Reactivate');
	});

	it('the Hand over tab: a leaver, in the own app, for a caller who may hand work over', async () => {
		const handoverPerms = [...ACTION.leadAssign, ...ACTION.leadRead];
		h.held = handoverPerms;
		await open();
		expect(tab('Hand over work')).toBeUndefined();
		h.member = member({ status: 'inactive' });
		await open({ scope: 'operator' });
		expect(tab('Hand over work')).toBeUndefined();
		await open({ handover: undefined });
		expect(tab('Hand over work')).toBeUndefined();
		await open();
		expect(tab('Hand over work')).toBeDefined();
		h.held = [];
		await open();
		expect(tab('Hand over work')).toBeUndefined();
	});

	it('keeps the Hand over tab closed while the hand-over is still moving, so a manual move never races it (LVR-I10)', async () => {
		h.held = [...ACTION.leadAssign, ...ACTION.leadRead];
		const handover = (status: 'running' | 'needs_owner' | 'needs_attention') =>
			member({
				status: 'inactive',
				handover: {
					id: '44444444-4444-4444-8444-444444444444',
					status,
					requests_cancelled: 0,
					reports: { moved: 0, skipped: 0 },
					work: []
				}
			});
		h.member = handover('running');
		await open();
		expect(tab('Hand over work')).toBeUndefined();
		h.member = handover('needs_owner');
		await open();
		expect(tab('Hand over work')).toBeDefined();
		h.member = handover('needs_attention');
		await open();
		expect(tab('Hand over work')).toBeDefined();
	});

	it('a leaver’s work is read only once Hand over work is opened, not on every look at them', async () => {
		// the panels read the leaver's leads and tasks (two lists, two summaries): a closed tab draws nothing
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.leadAssign, ...ACTION.leadRead];
		await open();
		expect(document.body.textContent).not.toContain('handover panels');
		tab('Hand over work')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
		(tab('Hand over work') as HTMLElement).click();
		flushSync();
		expect(document.body.textContent).toContain('handover panels');
	});

	it('"Move reports" only for a leaver with reports, to a caller who may update', async () => {
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.userUpdate];
		await open();
		expect(buttons()).not.toContain('Move reports');
		h.reports = [member({ membership_id: U(2), first_name: 'Sana', status: 'active' })];
		await open();
		expect(buttons()).toContain('Move reports');
	});

	it('a direct report opens through onOpen', async () => {
		h.reports = [member({ membership_id: U(2), first_name: 'Sana', last_name: 'Shah' })];
		await open();
		tab('Reports')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
		(tab('Reports') as HTMLElement).click();
		flushSync();
		const row = [
			...document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')
		].find((b) => b.textContent?.includes('Sana Shah'))!;
		row.click();
		expect(onOpen).toHaveBeenCalledWith(U(2));
	});

	it('the Hand over tab going away (the member reactivated) shows Profile, never a blank pane (RW3-M1)', async () => {
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.leadAssign, ...ACTION.leadRead];
		const { reactiveProps } = await import('../helpers/reactive-props.svelte.ts');
		const store = reactiveProps({ member: h.member });
		Object.defineProperty(h, 'member', { get: () => store.member, configurable: true });
		await open();
		(tab('Hand over work') as HTMLElement).click();
		flushSync();
		expect(document.body.textContent).toContain('handover panels');
		store.member = member({ status: 'active' });
		flushSync();
		expect(tab('Profile')?.getAttribute('aria-selected')).toBe('true');
		expect(document.body.textContent).toContain('ravi@sunrisepharma.in');
		Object.defineProperty(h, 'member', { value: member(), writable: true, configurable: true });
	});
});
