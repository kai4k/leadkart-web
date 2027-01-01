/**
 * MemberDetail: the member's pane. It never reads the whole company (its pickers search the directory); the Hand over
 * tab is offered only for a leaver, in the company's own app, to a caller who may hand work over; "Move reports"
 * only with reports; each footer action by its permission, and no footer at all when none is offered; a direct
 * report opens through `onOpen` (RW3-M10, RW3-M1, RW3-M11).
 */
import { type ComponentProps, createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	member: undefined as unknown as Record<string, unknown>,
	reports: [] as unknown[],
	held: [] as string[],
	roles: [] as unknown[],
	rosterAsked: false,
	reactivate: vi.fn(),
	activate: vi.fn(),
	// the caller: their own membership, rank, (when impersonating) the impersonation context, and Go's super-user flag
	me: { membershipId: '', rank: 5, impersonating: false, superUser: false }
}));

// its own queries need a QueryClient; the panel is covered on its own
vi.mock('#lib/features/employee-documents/index.ts', () => ({ EmployeeDocumentsPanel: () => {} }));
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
	usersKeys: {
		detail: (id: string) => ['users', 'detail', id],
		list: () => ['users', 'list'],
		membershipSearches: () => ['users', 'ms'],
		names: () => ['users', 'names']
	},
	usersListQuery: () => {
		h.rosterAsked = true;
		return { data: [] };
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
		mutateAsync: h.reactivate,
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
	rolesListQuery: () => ({
		get data() {
			return { roles: h.roles };
		}
	})
}));
vi.mock('#lib/features/auth/index.ts', async () => {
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
			get principal() {
				return { membershipId: h.me.membershipId };
			},
			get capabilities() {
				return {
					rank: h.me.rank,
					is_super_user: h.me.superUser,
					...(h.me.impersonating && { impersonation: {} })
				};
			}
		}
	};
});
const empty = vi.hoisted(() => async () => ({
	default: (await import('../stubs/Empty.svelte')).default
}));
vi.mock('#lib/features/users/components/MarkAsLeftDialog.svelte', empty);
vi.mock('#lib/features/users/components/ManagerSelectorDrawer.svelte', empty);
vi.mock('#lib/features/users/components/PermissionOverridesPanel.svelte', empty);
vi.mock('#lib/features/users/components/ReportingHistory.svelte', empty);
vi.mock('#lib/features/users/components/RoleAssignmentDrawer.svelte', empty);
vi.mock('#lib/features/users/components/TransferReportsDialog.svelte', empty);
vi.mock('#lib/features/users/components/MemberMobileDialog.svelte', empty);

import en from '#lib/i18n/locales/en.json';
import { ACTION } from '#lib/features/auth/permissions.ts';
import MemberDetail from '#lib/features/users/components/MemberDetail.svelte';
// MemberDetail fetches its reset, switch-off and activation surfaces on first need. They are loaded with the file here, as a
// browser holds a chunk it has fetched, so each test waits on what it asserts (a dialog, a password) and never on the
// first transform of those modules, which on a loaded machine outlasts any waitFor.
import '#lib/features/users/activation-surfaces.ts';
import '#lib/features/users/components/SwitchOffDialog.svelte';
import '#lib/features/account-recovery/components/ResetPasswordDialog.svelte';
import { fake, fakeMember, fakeRole, fakeUserHandover } from '../../support/fake/vitest.ts';
import {
	ActivateUsersResponse,
	ActivatedUserDto,
	TemporaryPasswordResponse
} from '../../../src/lib/api/generated/openapi-zod.ts';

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
let onOpen: ReturnType<typeof vi.fn<(membershipId: string) => void>>;

function open(props: Partial<ComponentProps<typeof MemberDetail>> = {}): Promise<void> {
	if (component) unmount(component);
	onOpen = vi.fn<(membershipId: string) => void>();
	component = mount(MemberDetail, {
		target,
		props: { id: U(1), onOpen, handover, ...props }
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
	h.roles = [];
	h.rosterAsked = false;
	h.me = { membershipId: U(99), rank: 5, impersonating: false, superUser: false };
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
		h.member = member({ status: 'left' });
		await open();
		expect(footer()).toBeNull();
	});

	it('offers Mark as left to an active member only with its permission', async () => {
		await open();
		expect(buttons()).not.toContain('Mark as left');
		h.held = [...ACTION.userDeactivate];
		await open();
		expect(buttons()).toContain('Mark as left');
	});

	// lane OW: Go answers a member's mobile to a caller who may update users; only an admin-set one assigns customers
	describe('the mobile', () => {
		const mobileAction = () => buttons().find((b) => b === 'Change mobile' || b === 'Add mobile');

		it('is shown in groups when Go answers it', async () => {
			h.member = member({ mobile: '+919876500001' });
			await open();
			expect(document.body.textContent).toContain('+91 98765 00001');
		});

		it('is offered to an Administrator-tier caller who may update, as Add or Change', async () => {
			h.held = [...ACTION.userUpdate];
			await open();
			expect(mobileAction()).toBe('Add mobile');
			h.member = member({ mobile: '+919876500001' });
			await open();
			expect(mobileAction()).toBe('Change mobile');
		});

		it('is not offered without the permission, below the Administrator tier, or for a leaver', async () => {
			h.member = member({ mobile: '+919876500001' });
			await open();
			expect(mobileAction()).toBeUndefined();
			h.held = [...ACTION.userUpdate];
			h.me.rank = 15;
			await open();
			expect(mobileAction()).toBeUndefined();
			h.me.rank = 5;
			h.member = member({ status: 'left', mobile: '+919876500001' });
			await open();
			expect(mobileAction()).toBeUndefined();
		});

		it('is offered to LeadKart staff inside the company who may update its users', async () => {
			h.held = [...ACTION.userUpdate];
			h.me.rank = 50;
			await open({ scope: 'operator' });
			expect(mobileAction()).toBe('Add mobile');
		});
	});

	// ADR 0078: an admin changes a sign-in email or resets a password; Go decides rank and company per target
	describe('account recovery', () => {
		const offered = () => buttons().filter((b) => b === 'Change email' || b === 'Reset password');

		it('is offered for an active member to an Administrator-tier caller who may update', async () => {
			h.held = [...ACTION.userUpdate];
			await open();
			expect(offered()).toEqual(['Change email', 'Reset password']);
		});

		it('is not offered without the permission, below the Administrator tier, to oneself, or for a leaver', async () => {
			await open();
			expect(offered()).toEqual([]);
			h.held = [...ACTION.userUpdate];
			h.me.rank = 15;
			await open();
			expect(offered()).toEqual([]);
			h.me.rank = 5;
			h.me.membershipId = U(1);
			await open();
			expect(offered()).toEqual([]);
			h.me.membershipId = U(99);
			h.member = member({ status: 'left' });
			await open();
			expect(offered()).toEqual([]);
		});

		// what Go requires (staff_authority_required, insufficient_rank): not an owner or a super-admin, strictly below the caller
		it('is not offered for an owner, a super-admin or a member the caller does not outrank', async () => {
			const role = (id: string, over: Record<string, unknown>) =>
				fakeRole({ id, is_super_admin: false, ...over });
			const U2 = (n: number) => `00000000-0000-4000-8000-00000000010${n}`;
			h.held = [...ACTION.userUpdate];
			h.roles = [
				role(U2(1), { hierarchy_level: 0 }),
				role(U2(2), { is_super_admin: true, hierarchy_level: 1 }),
				role(U2(3), { hierarchy_level: 5 }),
				role(U2(4), { hierarchy_level: 20 })
			];
			for (const roleId of [U2(1), U2(2), U2(3)]) {
				h.member = member({ role_ids: [roleId] });
				await open();
				expect(offered(), roleId).toEqual([]);
			}
			// caller rank 5 outranks level 20
			h.member = member({ role_ids: [U2(4)] });
			await open();
			expect(offered()).toEqual(['Change email', 'Reset password']);
		});

		it('is not offered in an impersonation session, nor to an operator inside a company', async () => {
			h.held = [...ACTION.userUpdate];
			h.me.impersonating = true;
			await open();
			expect(offered()).toEqual([]);
			h.me.impersonating = false;
			await open({ scope: 'operator' });
			expect(offered()).toEqual([]);
		});
	});

	// ADR 0078, re-review 2: reactivation issues a temporary password, so it is the reset's authority (Administrator
	// tier, `users.update`, strictly above the member, never an owner or super-admin) plus `users.reactivate`
	describe('reactivation', () => {
		const leaver = (over: Record<string, unknown> = {}) =>
			(h.member = member({ status: 'left', ...over }));
		const role = (id: string, over: Record<string, unknown>) =>
			fakeRole({ id, is_super_admin: false, ...over });
		const R = (n: number) => `00000000-0000-4000-8000-00000000020${n}`;

		it('is offered for a leaver to an Administrator-tier caller holding both permissions', async () => {
			leaver();
			h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
			await open();
			expect(buttons()).toContain('Reactivate');
		});

		it('is not offered without users.update, below the Administrator tier, or in an impersonation session', async () => {
			leaver();
			// the company's own permission only (the platform one would also satisfy users.update)
			h.held = ['identity.users.reactivate'];
			await open();
			expect(buttons()).not.toContain('Reactivate');
			h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
			h.me.rank = 15;
			await open();
			expect(buttons()).not.toContain('Reactivate');
			h.me.rank = 5;
			h.me.impersonating = true;
			await open();
			expect(buttons()).not.toContain('Reactivate');
		});

		it('is not offered for an owner, a super-admin or a member the caller does not outrank', async () => {
			h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
			h.roles = [
				role(R(1), { hierarchy_level: 0 }),
				role(R(2), { is_super_admin: true, hierarchy_level: 1 }),
				role(R(3), { hierarchy_level: 5 }),
				role(R(4), { hierarchy_level: 20 })
			];
			for (const roleId of [R(1), R(2), R(3)]) {
				leaver({ role_ids: [roleId] });
				await open();
				expect(buttons(), roleId).not.toContain('Reactivate');
			}
			leaver({ role_ids: [R(4)] });
			await open();
			expect(buttons()).toContain('Reactivate');
		});

		// Go (MayReturnMembersIn + MayReactivate): staff act under platform.users.manage; an owner also needs ownership
		describe('LeadKart staff inside a company', () => {
			const asStaff = async (held: string[], target: Record<string, unknown>) => {
				h.roles = [
					role(R(1), { hierarchy_level: 0 }),
					role(R(2), { is_super_admin: true, hierarchy_level: 1 }),
					role(R(4), { hierarchy_level: 20 })
				];
				leaver(target);
				h.held = held;
				await open({ scope: 'operator' });
				return buttons();
			};

			it('need platform.users.manage; the company permission alone is not enough', async () => {
				expect(await asStaff(['platform.users.manage'], { role_ids: [R(4)] })).toContain(
					'Reactivate'
				);
				expect(await asStaff(['identity.users.reactivate'], { role_ids: [R(4)] })).not.toContain(
					'Reactivate'
				);
			});

			it('need platform.tenants.ownership as well for an owner', async () => {
				expect(await asStaff(['platform.users.manage'], { role_ids: [R(1)] })).not.toContain(
					'Reactivate'
				);
				expect(
					await asStaff(['platform.users.manage', 'platform.tenants.ownership'], {
						role_ids: [R(1)]
					})
				).toContain('Reactivate');
			});

			// Go MayActOn: "only a super user may change a super-admin member"; no platform permission lifts it
			it('a super-admin member is a super user’s only, whatever platform permissions are held', async () => {
				const both = ['platform.users.manage', 'platform.tenants.ownership'];
				expect(await asStaff(both, { role_ids: [R(2)] })).not.toContain('Reactivate');
				h.me.superUser = true;
				expect(await asStaff(both, { role_ids: [R(2)] })).toContain('Reactivate');
			});
		});

		// review N2: "Find them in Team" lands here for a person this caller may not bring back; the pane says why
		// with the line Go's refusal would have said, and nothing when Reactivate is offered or not the caller's at all
		describe('why Reactivate is not offered', () => {
			const why = () =>
				document.querySelector('[data-testid="reactivate-refusal"]')?.textContent?.trim();

			it('says the refusal Go would answer, from inside the company and as staff', async () => {
				h.roles = [
					role(R(1), { hierarchy_level: 0 }),
					role(R(2), { is_super_admin: true, hierarchy_level: 1 }),
					role(R(3), { hierarchy_level: 5 })
				];
				h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
				leaver({ role_ids: [R(1)] });
				await open();
				expect(why()).toBe(en.errors.code.staff_authority_required);
				leaver({ role_ids: [R(3)] });
				await open();
				expect(why()).toBe(en.errors.code.insufficient_rank);
				h.held = ['platform.users.manage'];
				leaver({ role_ids: [R(1)] });
				await open({ scope: 'operator' });
				expect(why()).toBe(en.errors.code.ownership_authority_required);
				h.held = ['platform.users.manage', 'platform.tenants.ownership'];
				leaver({ role_ids: [R(2)] });
				await open({ scope: 'operator' });
				expect(why()).toBe(en.errors.code.insufficient_rank);
			});

			it('says nothing when Reactivate is offered, for an active member, or to a caller who may not reactivate here', async () => {
				h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
				leaver();
				await open();
				expect(buttons()).toContain('Reactivate');
				expect(why()).toBeUndefined();
				h.member = member({ status: 'active', role_ids: [] });
				await open();
				expect(why()).toBeUndefined();
				h.held = [];
				h.roles = [role(R(1), { hierarchy_level: 0 })];
				leaver({ role_ids: [R(1)] });
				await open();
				expect(why()).toBeUndefined();
			});
		});

		it('opens the reset dialog in its reactivate mode and shows the password once', async () => {
			leaver();
			h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
			h.reactivate.mockResolvedValue(
				fake(TemporaryPasswordResponse, { temporary_password: 'Tmp-Secret-Value-123' })
			);
			await open();
			[...document.querySelectorAll('button')]
				.find((b) => b.textContent?.trim() === 'Reactivate')!
				.click();
			await vi.waitFor(() => {
				flushSync();
				expect(document.body.textContent).toContain('Reactivate Ravi Kumar');
			});
			expect(document.body.textContent).not.toContain('Tmp-Secret-Value-123');
			document.querySelector<HTMLFormElement>('#reactivate-member-form')!.requestSubmit();
			await vi.waitFor(() => {
				flushSync();
				expect(document.querySelector('[data-testid="temporary-password"]')?.textContent).toBe(
					'Tmp-Secret-Value-123'
				);
			});
			expect(h.reactivate).toHaveBeenCalledExactlyOnceWith({ id: U(1) });
		});
	});

	// ADR 0079: a switched-off member is activated like a bulk activation of one; the result shows the password once
	it('Activate on a switched-off member activates them and shows the password once', async () => {
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
		h.activate.mockResolvedValue(
			fake(ActivateUsersResponse, {
				activated: [
					fake(ActivatedUserDto, {
						membership_id: U(1),
						name: 'Ravi Kumar',
						temporary_password: 'Tmp-Activate-Value-1'
					})
				],
				skipped: [],
				remaining: 0,
				not_allowed: 0
			})
		);
		await open();
		const activate = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Activate'
		)!;
		expect(activate.disabled).toBe(false);
		activate.click();
		await vi.waitFor(() => {
			flushSync();
			expect(document.querySelector('[data-testid="temporary-password"]')?.textContent).toBe(
				'Tmp-Activate-Value-1'
			);
		});
		expect(document.body.textContent).toContain('1 member activated');
		expect(h.activate).toHaveBeenCalledExactlyOnceWith({
			membership_ids: [U(1)],
			all_inactive: false
		});
	});

	// review I-2: a second click while the lazy chunk loads must not start a second activation (a second POST whose
	// answer would replace the first, losing the password the first call issued)
	it('a double-click on Activate while its chunk loads makes one call and shows its password', async () => {
		h.activate.mockReset();
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
		h.activate.mockResolvedValue(
			fake(ActivateUsersResponse, {
				activated: [
					fake(ActivatedUserDto, {
						membership_id: U(1),
						temporary_password: 'Tmp-Double-Click-1'
					})
				],
				skipped: [],
				remaining: 0,
				not_allowed: 0
			})
		);
		await open();
		const activate = () =>
			[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Activate')!;
		activate().click();
		flushSync();
		// busy from the first click, while the chunk is still on its way
		expect(activate().getAttribute('aria-busy')).toBe('true');
		activate().click();
		await vi.waitFor(() => {
			flushSync();
			expect(document.querySelector('[data-testid="temporary-password"]')?.textContent).toBe(
				'Tmp-Double-Click-1'
			);
		});
		expect(h.activate).toHaveBeenCalledOnce();
	});

	// review M-1: the Activate button is gone once the member is active, so focus goes to the pane's heading
	it('closing the activation result puts focus on the pane heading, never the body', async () => {
		h.activate.mockReset();
		h.member = member({ status: 'inactive' });
		h.held = [...ACTION.userReactivate, ...ACTION.userUpdate];
		h.activate.mockResolvedValue(
			fake(ActivateUsersResponse, {
				activated: [fake(ActivatedUserDto, { membership_id: U(1) })],
				skipped: [],
				remaining: 0,
				not_allowed: 0
			})
		);
		await open();
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.trim() === 'Activate')!
			.click();
		const done = await vi.waitFor(() => {
			flushSync();
			const b = [...document.querySelectorAll('[role="dialog"] button')].find(
				(x) => x.textContent?.trim() === 'Done'
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		// in the app the member is read again as active and the footer's Activate goes: focus lands on the heading
		// whatever the footer holds by then
		done.click();
		await vi.waitFor(() => {
			flushSync();
			expect(document.querySelector('[role="dialog"]')).toBeNull();
			expect(document.activeElement?.tagName).toBe('H2');
			expect(document.activeElement?.textContent?.trim()).toBe('Ravi Kumar');
		});
	});

	it('the Hand over tab: a leaver, in the own app, for a caller who may hand work over', async () => {
		const handoverPerms = [...ACTION.leadAssign, ...ACTION.leadRead];
		h.held = handoverPerms;
		await open();
		expect(tab('Hand over work')).toBeUndefined();
		h.member = member({ status: 'left' });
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
				status: 'left',
				handover: fakeUserHandover({
					id: '44444444-4444-4444-8444-444444444444',
					status,
					work: []
				})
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
		h.member = member({ status: 'left' });
		h.held = [...ACTION.leadAssign, ...ACTION.leadRead];
		await open();
		expect(document.body.textContent).not.toContain('handover panels');
		tab('Hand over work')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
		(tab('Hand over work') as HTMLElement).click();
		flushSync();
		expect(document.body.textContent).toContain('handover panels');
	});

	it('"Move reports" only for a leaver with reports, to a caller who may update', async () => {
		h.member = member({ status: 'left' });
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
		h.member = member({ status: 'left' });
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
