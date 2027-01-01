/**
 * Team: picking another member while the open member's single Activate runs, or while its temporary password is still
 * on screen, asks first. The pane is keyed by the open member, so going would remount it and the password, shown once,
 * could never be shown again (Plan 1 review, parked finding). "Stay" keeps the member and the password.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	items: [] as Array<Record<string, unknown>>,
	held: [] as string[],
	activate: vi.fn()
}));

// the Import filter's choices (the company's past team imports): none here
vi.mock('#lib/features/imports/index.ts', () => ({
	pastImportsList: () => ({ items: [] })
}));
vi.mock('#lib/features/users/queries.ts', () => ({
	membersList: () =>
		fakeInfiniteList({
			query: {},
			meta: { active: 1, inactive: 1, left: 0 },
			get items() {
				return h.items;
			},
			state: 'ready',
			error: null,
			isFetching: false,
			isFetchingNextPage: false,
			hasNextPage: false,
			truncated: false
		}),
	leaverReportsQuery: () => ({ data: [] }),
	memberNamesQuery: () => ({ data: new Map() }),
	userDetailQuery: (getId: () => string) => ({
		get data() {
			return h.items.find((m) => m.membership_id === getId());
		},
		isPending: false,
		isError: false,
		error: null
	}),
	directReportsQuery: () => ({ data: [], isPending: false, isSuccess: true }),
	usersKeys: {
		detail: (id: string) => ['users', 'detail', id],
		list: () => ['users', 'list'],
		membershipSearches: () => ['users', 'ms'],
		names: () => ['users', 'names']
	},
	memberRecovery: {
		change: vi.fn(),
		reset: vi.fn(),
		detail: (id: string) => ['users', 'detail', id],
		lists: () => []
	},
	reactivateUserMutation: () => ({
		isPending: false,
		mutate: vi.fn(),
		mutateAsync: vi.fn(),
		reset: vi.fn()
	}),
	activateMembersMutation: () => ({ mutateAsync: h.activate, reset: vi.fn() }),
	removeManagerMutation: () => ({ isPending: false, mutate: vi.fn() }),
	retryHandoverMutation: () => ({ isPending: false, mutate: vi.fn() })
}));
vi.mock('#lib/features/account-recovery/queries.ts', () => ({
	changeEmailMutation: () => ({ isPending: false, mutateAsync: vi.fn(), reset: vi.fn() }),
	resetPasswordMutation: () => ({ isPending: false, mutateAsync: vi.fn(), reset: vi.fn() })
}));
vi.mock('#lib/features/roles/index.ts', () => ({
	rolesListQuery: () => ({ data: { roles: [] } })
}));
vi.mock('#lib/features/auth/index.ts', async () => {
	const { persona } = await import('../../support/go-personas.ts');
	const { userStatus, USER_STATUS_OPTIONS, displayName } =
		await import('#lib/features/auth/view-models.ts');
	const { ACTION, isBelowAdminTier } = await import('#lib/features/auth/permissions.ts');
	return {
		userStatus,
		USER_STATUS_OPTIONS,
		displayName,
		ACTION,
		isBelowAdminTier,
		session: {
			canAny: (...perms: string[]) => perms.some((p) => h.held.includes(p)),
			principal: { membershipId: '00000000-0000-4000-8000-000000000099' },
			get capabilities() {
				return persona({ grants: h.held, rank: 5 });
			}
		}
	};
});
const empty = vi.hoisted(() => async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/components/CreateUserDrawer.svelte', empty);
vi.mock('#lib/features/users/components/MarkAsLeftDialog.svelte', empty);
vi.mock('#lib/features/users/components/ManagerSelectorDrawer.svelte', empty);
vi.mock('#lib/features/users/components/PermissionOverridesPanel.svelte', empty);
vi.mock('#lib/features/users/components/ReportingHistory.svelte', empty);
vi.mock('#lib/features/users/components/RoleAssignmentDrawer.svelte', empty);
vi.mock('#lib/features/users/components/TransferReportsDialog.svelte', empty);

const nav = vi.hoisted(() => ({
	page: undefined as unknown as TestPage,
	history: undefined as unknown as FakeHistory
}));
vi.mock('$app/state', async () => {
	const { createReactiveUrlPage } = await import('../helpers/reactive-page.svelte.ts');
	nav.page = createReactiveUrlPage(new URL('http://localhost/settings/users'));
	return { page: nav.page };
});
vi.mock('$app/navigation', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	beforeNavigate: vi.fn(),
	goto: (to: string, opts?: { state?: App.PageState; replace?: boolean }) =>
		nav.history.goto(to, opts)
}));

import { createFakeHistory, type FakeHistory, type TestPage } from '../helpers/fake-history.ts';
import { createListSearch } from '#lib/hooks/use-list-search.svelte.ts';
import { ACTION } from '#lib/features/auth/permissions.ts';
import { ACTIVATION_LEAVE_GUARD } from '#lib/features/users/view-models-activation.ts';
import TeamApp from '#lib/features/users/components/TeamApp.svelte';
import { fake, fakeMember } from '../../support/fake/vitest.ts';
import { ActivateUsersResponse, ActivatedUserDto } from '#lib/api/generated/contract/users.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** The activation surfaces load as a lazy chunk: under a full parallel run that can take longer than the default second. */
const CHUNK = { timeout: 5000 };

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	h.items = [
		fakeMember(
			{ membership_id: U(1), first_name: 'Ravi', last_name: 'Kumar', status: 'inactive' },
			{ include: [] }
		),
		fakeMember(
			{ membership_id: U(2), first_name: 'Kiran', last_name: 'Rao', status: 'active' },
			{ include: [] }
		)
	];
	h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
	h.activate.mockReset();
	nav.page.url = new URL('http://localhost/settings/users');
	nav.page.state = {};
	nav.history = createFakeHistory(nav.page);
	target = document.body.appendChild(document.createElement('div'));
	component = mount(TeamApp, { target, props: { search: createListSearch() } });
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	nav.history.restore();
	target.remove();
	document.body.innerHTML = '';
	vi.restoreAllMocks();
});

const row = (name: string) =>
	[...document.querySelectorAll<HTMLButtonElement>('[data-slot="list-row"] button')].find((b) =>
		b.textContent?.includes(name)
	)!;
const paneHeading = () =>
	document.querySelector('[data-testid="member-detail"] h2')?.textContent?.trim();
const password = () =>
	document.querySelector('[data-testid="temporary-password"]')?.textContent ?? null;

function activated(temporaryPassword: string) {
	return fake(ActivateUsersResponse, {
		activated: [
			fake(ActivatedUserDto, {
				membership_id: U(1),
				name: 'Ravi Kumar',
				temporary_password: temporaryPassword
			})
		],
		skipped: [],
		remaining: 0,
		not_allowed: 0
	});
}

describe('Team: switching members during an activation', () => {
	it('asks while the Activate runs and after; "stay" keeps the member and the password on screen', async () => {
		let answer!: (value: unknown) => void;
		h.activate.mockReturnValue(new Promise((resolve) => (answer = resolve)));
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
		row('Ravi Kumar').click();
		flushSync();
		expect(paneHeading()).toBe('Ravi Kumar');
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Activate')!
			.click();
		await vi.waitFor(() => expect(h.activate).toHaveBeenCalledOnce(), CHUNK);

		// in flight: the click on another member asks, and "stay" stays
		row('Kiran Rao').click();
		flushSync();
		expect(ask).toHaveBeenCalledExactlyOnceWith(ACTIVATION_LEAVE_GUARD);
		expect(paneHeading()).toBe('Ravi Kumar');

		answer(activated('Tmp-Switch-Value-1'));
		await vi.waitFor(() => {
			flushSync();
			expect(password()).toBe('Tmp-Switch-Value-1');
		});

		// the password on screen, not yet saved: asked again, and declining keeps it
		row('Kiran Rao').click();
		flushSync();
		expect(ask).toHaveBeenCalledTimes(2);
		expect(password()).toBe('Tmp-Switch-Value-1');
		expect(paneHeading()).toBe('Ravi Kumar');
	});

	it('"leave" opens the other member', async () => {
		h.activate.mockResolvedValue(activated('Tmp-Switch-Value-2'));
		const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
		row('Ravi Kumar').click();
		flushSync();
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Activate')!
			.click();
		await vi.waitFor(() => {
			flushSync();
			expect(password()).toBe('Tmp-Switch-Value-2');
		}, CHUNK);
		row('Kiran Rao').click();
		flushSync();
		expect(ask).toHaveBeenCalledOnce();
		expect(paneHeading()).toBe('Kiran Rao');
		expect(password()).toBeNull();
	});
});
