/**
 * The Manager, Permission-overrides and Role-assignment sheets on the real components and real mutation machinery:
 * their fields, what each sends, and the caller's own 403 / 404 / 409 lines. Parity with the sheets they replaced.
 * No field of these three forms has a validator, so validation on blur has nothing to say: a blur stays silent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	held: [] as string[],
	// the caller: a company admin by default; LeadKart staff in their own tenant is { is_platform: true }
	caps: { is_platform: false } as {
		is_platform: boolean;
		impersonation?: unknown;
		effective_permissions?: string[];
	},
	inTenantContext: false,
	// an operator scoped into LeadKart's own tenant: a tenant context that is not a company
	inPlatformScope: false,
	// what `GET /v1/users/{id}` answers for the overrides panel (undefined = still loading)
	detail: undefined as unknown,
	detailError: false,
	// a detail the test can change AFTER mount (the refetch landing): reactive, wins over `detail` once set
	live: undefined as unknown as { v: unknown },
	refetch: undefined as unknown as () => unknown,
	// the options each `createQuery` was given (a function, read at the moment of the call)
	queryOptions: [] as Array<() => Record<string, unknown>>,
	// the members the directory search answers (the manager picker's hits)
	directory: [] as unknown[]
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) => {
	const { reactiveProps } = await import('../helpers/reactive-props.svelte.ts');
	h.live = reactiveProps<{ v: unknown }>({ v: undefined });
	return (await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (options: () => Record<string, unknown>) => {
				// recorded at creation, read by the tests at the moment they ask
				h.queryOptions.push(options);
				// the directory search (`GET /users?q=`, the manager picker): what Go answered for the typed text
				const isSearch = () => (options().queryKey as unknown[]).includes('search');
				return {
					get data() {
						return isSearch() ? { items: h.directory, has_more: false } : (h.live.v ?? h.detail);
					},
					isFetching: false,
					get isPending() {
						return h.detail === undefined && !h.detailError;
					},
					get isError() {
						return h.detailError;
					},
					error: null,
					refetch: () => h.refetch()
				};
			}
		},
		{ swallowRejections: true }
	);
});
vi.mock('$app/navigation', () => ({ beforeNavigate: vi.fn(), invalidate: vi.fn() }));
vi.mock('#lib/api/capabilities-refresh.ts', () => ({ refreshCapabilities: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	toast: toastMock
}));
// The auth barrel also exports form components that need SvelteKit's form runtime.
vi.mock('#lib/features/auth/index.ts', async () => {
	const { displayName, initials } = await import('#lib/utils/person-name.ts');
	const { ACTION } = await import('#lib/features/auth/permissions.ts');
	return {
		displayName,
		initials,
		ACTION,
		session: {
			canAny: (...perms: string[]) => perms.some((p) => h.held.includes(p)),
			get capabilities() {
				return h.caps;
			},
			get inTenantContext() {
				return h.inTenantContext;
			},
			get inCompanyScope() {
				return h.inTenantContext && !h.inPlatformScope;
			}
		}
	};
});
const gw = vi.hoisted(() => ({
	assignManager: vi.fn(),
	removeManager: vi.fn(),
	replacePermissionOverrides: vi.fn(),
	assignRole: vi.fn(),
	revokeRole: vi.fn()
}));
vi.mock('#lib/features/users/api.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));
vi.mock('#lib/features/users/api', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	...gw
}));

import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { settledAfter } from '../helpers/wait.ts';
import {
	clearCombobox,
	comboboxOptions,
	comboboxTrigger,
	pickComboboxOption,
	searchCombobox
} from '../helpers/combobox.ts';
import { createQueryClient } from '#lib/api/query-client.ts';
import en from '../../../src/lib/i18n/locales/en.json';
import {
	ApiError,
	AuthError,
	ConflictError,
	NotFoundError,
	ValidationError
} from '#lib/api/api-errors.ts';
import { ACTION } from '#lib/features/auth/permissions.ts';
import { usersKeys } from '#lib/features/users/queries.ts';
import ManagerSelectorDrawer from '#lib/features/users/components/ManagerSelectorDrawer.svelte';
import PermissionOverridesPanel from '#lib/features/users/components/PermissionOverridesPanel.svelte';
import RoleAssignmentDrawer from '#lib/features/users/components/RoleAssignmentDrawer.svelte';
import { fakeMember, fakeRole } from '../../support/fake/vitest.ts';
import type { RoleDto, UserDto } from '#lib/features/users/types.ts';

// short ids ('m1') are what the assertions read, so the overrides are not held to Go's UUIDs
const fakeUser = (n: number, over: Record<string, unknown> = {}) =>
	fakeMember(
		{
			membership_id: `m${n}`,
			person_id: `p${n}`,
			email: `user${n}@example.com`,
			first_name: `User${n}`,
			last_name: 'Test',
			status: 'active',
			role_ids: [],
			...over
		},
		{ include: [], lenient: true }
	) as UserDto;
const role = (id: string, name: string, over: Partial<RoleDto> = {}) =>
	fakeRole(
		{ id, name, is_system_default: false, is_super_admin: false, is_active: true, ...over },
		{ include: [], lenient: true }
	);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const onOpenChange = vi.fn();

beforeEach(() => {
	vi.clearAllMocks();
	h.refetch = vi.fn();
	h.detail = undefined;
	h.live.v = undefined;
	h.detailError = false;
	h.queryOptions = [];
	h.caps = { is_platform: false };
	h.inTenantContext = false;
	h.inPlatformScope = false;
	h.qc = createQueryClient();
	vi.spyOn(h.qc, 'invalidateQueries').mockResolvedValue(undefined);
	h.held = [...ACTION.roleAssign, ...ACTION.roleRevoke];
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const banner = () => document.querySelector('[role="alert"]')?.textContent?.trim();
const press = (label: string) =>
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;

describe('ManagerSelectorDrawer', () => {
	// Go's maySetManager: a member still with the company STRICTLY more senior (a lower level) than the subordinate.
	const levels = [
		role('r-user', 'User', { hierarchy_level: 50 }),
		role('r-lead', 'Lead', { hierarchy_level: 25 }),
		role('r-manager', 'Manager', { hierarchy_level: 15 })
	];
	const users = [
		fakeUser(1, { reports_to: 'm2', role_ids: ['r-user'] }),
		fakeUser(2, { role_ids: ['r-manager'] }),
		fakeUser(3, { role_ids: ['r-lead'] }),
		fakeUser(4, { status: 'left', role_ids: ['r-manager'] }),
		fakeUser(5, { role_ids: ['r-user'] }), // a peer: Go refuses a lateral link
		fakeUser(6) // no role: the least senior rank
	];
	// User1's manager on record, as the names read has them
	const M2: { display_name: string; status: 'active' | 'inactive' | 'left' } = {
		display_name: 'User2 Test',
		status: 'active'
	};
	function open(user = users[0]!, currentManager = user === users[0] ? M2 : undefined) {
		const props = reactiveProps<ComponentProps<typeof ManagerSelectorDrawer>>({
			open: true,
			user,
			currentManager,
			roleList: levels,
			onOpenChange
		});
		component = mount(ManagerSelectorDrawer, { target, props });
		flushSync();
	}
	const field = () => comboboxTrigger('Reports to');
	const choose = async (name: string) => {
		await searchCombobox(field(), 'User');
		await pickComboboxOption(name);
	};
	const save = () => {
		document.querySelector<HTMLFormElement>('#manager-form')!.requestSubmit();
		flushSync();
	};

	beforeEach(() => {
		h.directory = users;
	});

	it('is a typeahead over the directory: never a list of the whole company (RW3-M4)', () => {
		open();
		expect(document.querySelector('select[name="manager"]')).toBeNull();
		expect(field().textContent).toContain('User2 Test');
		expect(document.body.textContent).toContain('Manager for User1 Test');
	});

	it('offers only the ACTIVE members more senior than the user, from what the search answers', async () => {
		open();
		await searchCombobox(field(), 'User');
		// not m4 (left), not m5 (a peer), not m6 (no role), not the user
		await vi.waitFor(() => expect(comboboxOptions()).toEqual(['User2 Test', 'User3 Test']));
	});

	it('a team lead is offered the manager only: nobody at their own level or below', async () => {
		open(users[2]);
		await searchCombobox(field(), 'User');
		await vi.waitFor(() => expect(comboboxOptions()).toEqual(['User2 Test']));
	});

	it('a manager no longer known stays visible, and saving without a change sends nothing', async () => {
		open(fakeUser(7, { reports_to: 'gone', role_ids: ['r-user'] }));
		expect(field().textContent).toContain('Current manager (no longer with the company)');
		await settledAfter(save);
		expect(gw.assignManager).not.toHaveBeenCalled();
		expect(gw.removeManager).not.toHaveBeenCalled();
	});

	it('a current manager who left is named, not dropped', () => {
		open(fakeUser(8, { reports_to: 'm4', role_ids: ['r-user'] }), {
			display_name: 'User4 Test',
			status: 'left'
		});
		expect(field().textContent).toContain('User4 Test (left, can no longer be assigned)');
	});

	it('a blur says nothing: the form has no validator', () => {
		open();
		field().dispatchEvent(new FocusEvent('blur'));
		flushSync();
		expect(field().getAttribute('aria-invalid')).not.toBe('true');
		expect(banner()).toBeUndefined();
	});

	it('Save with another manager sends { manager_id } for this membership, then closes', async () => {
		gw.assignManager.mockResolvedValue(undefined);
		open();
		await choose('User3 Test');
		save();
		await vi.waitFor(() => expect(gw.assignManager).toHaveBeenCalledTimes(1));
		expect(gw.assignManager).toHaveBeenCalledWith('m1', { manager_id: 'm3' });
		expect(gw.removeManager).not.toHaveBeenCalled();
		await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
	});

	it('clearing the manager of a user who has one removes it', async () => {
		gw.removeManager.mockResolvedValue(undefined);
		open();
		clearCombobox();
		save();
		await vi.waitFor(() => expect(gw.removeManager).toHaveBeenCalledWith('m1'));
		expect(gw.assignManager).not.toHaveBeenCalled();
	});

	it('no manager for a user who has none sends nothing', async () => {
		open(users[1]);
		await settledAfter(save);
		expect(gw.assignManager).not.toHaveBeenCalled();
		expect(gw.removeManager).not.toHaveBeenCalled();
	});

	it.each([
		['403', () => new AuthError(403), "You don't have permission to change this user's manager."],
		['404', () => new NotFoundError('/v1/users/m1/manager'), 'This member could not be found.'],
		['409', () => new ConflictError(), 'This manager assignment conflicts with an existing one.']
	])('a %s answer is the sheet`s own banner line', async (_s, make, line) => {
		gw.assignManager.mockRejectedValue(make());
		open();
		await choose('User3 Test');
		save();
		await vi.waitFor(() => expect(banner()).toBe(line));
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	it('a field error on manager_id lands on the one field the form has', async () => {
		gw.assignManager.mockRejectedValue(new ValidationError({ manager_id: 'required' }, 422));
		open();
		await choose('User3 Test');
		save();
		await vi.waitFor(() => expect(field().getAttribute('aria-invalid')).toBe('true'));
	});
});

describe('PermissionOverridesPanel', () => {
	const withOverrides = () =>
		fakeUser(1, {
			permission_overrides: {
				granted: [
					{ name: 'crm.leads.read' },
					{ name: 'crm.leads.export', expires_at: '2026-12-01T00:00:00Z' }
				],
				revoked: ['crm.leads.delete']
			},
			overrides_version: 'v7'
		});
	function open(detail: unknown = withOverrides()) {
		h.detail = detail ?? undefined;
		const props = reactiveProps<ComponentProps<typeof PermissionOverridesPanel>>({
			open: true,
			user: fakeUser(1),
			onOpenChange
		});
		component = mount(PermissionOverridesPanel, { target, props });
		flushSync();
	}
	const tags = () => [
		...document.querySelectorAll<HTMLInputElement>('input[type="text"], input:not([type])')
	];
	const addTag = (input: HTMLInputElement, text: string) => {
		input.focus();
		input.value = text;
		input.dispatchEvent(new Event('input', { bubbles: true }));
		input.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
		);
		flushSync();
	};
	const save = () => {
		document.querySelector<HTMLFormElement>('#permission-overrides-form')!.requestSubmit();
		flushSync();
	};
	const body = (extra: Record<string, unknown>) => ({
		overrides_version: 'v7',
		granted: ['crm.leads.read', 'crm.leads.export'],
		revoked: ['crm.leads.delete'],
		...extra
	});

	it("reads the member's detail by membership_id, fresh on open (the form is seeded from Go's read)", () => {
		open();
		expect(h.queryOptions.at(-1)!()).toMatchObject({
			queryKey: usersKeys.detail('m1'),
			enabled: true,
			staleTime: 0
		});
	});

	it('has the two tag fields, the title and the submit label, seeded with what the member has now', () => {
		open();
		expect(document.body.textContent).toContain('Permission overrides for User1 Test');
		expect(document.body.textContent).toContain('Extra grants');
		expect(document.body.textContent).toContain('Revocations');
		expect(press('Apply overrides')).toBeTruthy();
		expect(tags().length).toBeGreaterThanOrEqual(2);
		for (const name of ['crm.leads.read', 'crm.leads.export', 'crm.leads.delete'])
			expect(document.body.textContent).toContain(name);
	});

	it('the end-date hint follows the form: a grant taken out of the list no longer says it ends', () => {
		open();
		expect(document.body.textContent).toMatch(/crm\.leads\.export ends on/);
		document.querySelector<HTMLElement>('button[aria-label="Remove crm.leads.export"]')!.click();
		flushSync();
		expect(document.body.textContent).not.toMatch(/crm\.leads\.export ends on/);
	});

	it('says which grant ends, so re-sending it is not mistaken for making it permanent', () => {
		open();
		expect(document.body.textContent).toMatch(/crm\.leads\.export.*ends.*2026/s);
	});

	it('sends the whole set the form shows plus the version it read, and nothing it did not show', async () => {
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open();
		const [grants, revokes] = tags();
		addTag(grants!, 'crm.leads.reassign');
		addTag(revokes!, 'crm.leads.manage');
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(1));
		expect(gw.replacePermissionOverrides).toHaveBeenCalledWith(
			'm1',
			body({
				granted: ['crm.leads.read', 'crm.leads.export', 'crm.leads.reassign'],
				revoked: ['crm.leads.delete', 'crm.leads.manage']
			})
		);
	});

	it('granting a role-management name on a company member is refused in the form (Go: 403 grant_exceeds_authority), and so is adding one to the revocations', async () => {
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open();
		const [grants, revokes] = tags();
		addTag(grants!, 'identity.roles.update');
		save();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain("can't be granted to a member")
		);
		expect(gw.replacePermissionOverrides).not.toHaveBeenCalled();
		document
			.querySelector<HTMLElement>('button[aria-label="Remove identity.roles.update"]')!
			.click();
		flushSync();
		addTag(revokes!, 'identity.roles.manage');
		save();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain("can't be added to a member's revocations")
		);
		expect(gw.replacePermissionOverrides).not.toHaveBeenCalled();
	});

	it('a revocation of a role-management name the member already has stays; clearing it is sent', async () => {
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open(
			fakeUser(1, {
				permission_overrides: {
					granted: [],
					revoked: ['identity.roles.manage', 'crm.leads.delete']
				},
				overrides_version: 'v7'
			})
		);
		// untouched: the stale one is sent back as it was (Go keeps it)
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(1));
		// cleared: sent without it
		document
			.querySelector<HTMLElement>('button[aria-label="Remove identity.roles.manage"]')!
			.click();
		flushSync();
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(2));
		expect(gw.replacePermissionOverrides).toHaveBeenLastCalledWith('m1', {
			overrides_version: 'v7',
			granted: [],
			revoked: ['crm.leads.delete']
		});
	});

	async function refusedGrant() {
		open();
		addTag(tags()[0]!, 'identity.roles.create');
		save();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain("can't be granted to a member")
		);
		expect(gw.replacePermissionOverrides).not.toHaveBeenCalled();
	}

	const staffCaps = { is_platform: true, effective_permissions: ['platform.roles.manage'] };

	it('an operator acting inside a company is refused like the company', async () => {
		h.caps = staffCaps;
		h.inTenantContext = true;
		await refusedGrant();
	});

	it('an impersonation session is refused like the company', async () => {
		h.caps = { ...staffCaps, impersonation: { session_id: 's' } };
		await refusedGrant();
	});

	it('LeadKart staff without role-management authority are refused (Go mayManageRoles)', async () => {
		h.caps = { is_platform: true, effective_permissions: ['platform.users.manage'] };
		await refusedGrant();
	});

	it('LeadKart staff in their own tenant may grant and revoke the names (Go mayConferManaged)', async () => {
		h.caps = staffCaps;
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open();
		const [grants, revokes] = tags();
		addTag(grants!, 'identity.roles.update');
		addTag(revokes!, 'identity.roles.manage');
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(1));
	});

	it('an operator scoped into LeadKart own tenant (a context, not a company) may grant the names', async () => {
		h.caps = staffCaps;
		h.inTenantContext = true;
		h.inPlatformScope = true;
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open();
		addTag(tags()[0]!, 'identity.roles.create');
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(1));
	});

	it('a role-management grant the member already has stays; clearing it is sent; a new one is refused', async () => {
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open(
			fakeUser(1, {
				permission_overrides: {
					granted: [{ name: 'identity.roles.manage' }, { name: 'crm.leads.read' }],
					revoked: []
				},
				overrides_version: 'v3'
			})
		);
		// untouched: the stale grant goes back as it was
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(1));
		expect(gw.replacePermissionOverrides).toHaveBeenLastCalledWith('m1', {
			overrides_version: 'v3',
			granted: ['identity.roles.manage', 'crm.leads.read'],
			revoked: []
		});
		// a NEW managed grant beside it is refused
		addTag(tags()[0]!, 'identity.roles.update');
		save();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain("can't be granted to a member")
		);
		expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(1);
		// clearing both managed ones is sent
		for (const n of ['identity.roles.update', 'identity.roles.manage'])
			document.querySelector<HTMLElement>(`button[aria-label="Remove ${n}"]`)!.click();
		flushSync();
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(2));
		expect(gw.replacePermissionOverrides).toHaveBeenLastCalledWith('m1', {
			overrides_version: 'v3',
			granted: ['crm.leads.read'],
			revoked: []
		});
	});

	it('a member with no overrides: empty lists are a valid submit and still carry the version', async () => {
		gw.replacePermissionOverrides.mockResolvedValue(undefined);
		open(
			fakeUser(1, { permission_overrides: { granted: [], revoked: [] }, overrides_version: 'v1' })
		);
		save();
		await vi.waitFor(() =>
			expect(gw.replacePermissionOverrides).toHaveBeenCalledWith('m1', {
				overrides_version: 'v1',
				granted: [],
				revoked: []
			})
		);
	});

	it('waits for the read: no form while the member loads', () => {
		open(null);
		expect(document.querySelector('#permission-overrides-form')).toBeNull();
		expect(document.body.textContent).toContain('Loading');
	});

	it('when Go sends no overrides (the caller may not act on this member) there is nothing to edit', () => {
		open(fakeUser(1));
		expect(document.querySelector('#permission-overrides-form')).toBeNull();
		expect(document.body.textContent).toContain('cannot be shown');
	});

	it('Go sent overrides but no overrides_version: nothing to save against, so no form', () => {
		open(fakeUser(1, { permission_overrides: { granted: [], revoked: [] } }));
		expect(document.querySelector('#permission-overrides-form')).toBeNull();
	});

	it('a failed read says so and offers no form', () => {
		h.detailError = true;
		open(null);
		expect(document.querySelector('#permission-overrides-form')).toBeNull();
		expect(document.body.textContent).toContain('could not be loaded');
	});

	it.each([
		['403', () => new AuthError(403), "You don't have permission to manage permission overrides."],
		[
			'404',
			() => new NotFoundError('/v1/users/m1/permission-overrides'),
			'This member could not be found.'
		]
	])('a %s answer is the sheet`s own banner line', async (_s, make, line) => {
		gw.replacePermissionOverrides.mockRejectedValue(make());
		open();
		save();
		await vi.waitFor(() => expect(banner()).toBe(line));
	});

	it('409 overrides_changed is a calm "changed, reload" line, the set is re-read, and the next save cannot overwrite it', async () => {
		gw.replacePermissionOverrides.mockRejectedValue(new ConflictError());
		open();
		// the re-read lands with a NEWER version while the form is still open
		h.refetch = vi.fn(() => {
			h.detail = { ...(withOverrides() as object), overrides_version: 'v8' };
			flushSync();
		});
		save();
		await vi.waitFor(() => expect(banner()).toContain('changed while you were editing'));
		expect(h.refetch).toHaveBeenCalled();
		// the version it saves with is still the one the form was opened on
		save();
		await vi.waitFor(() => expect(gw.replacePermissionOverrides).toHaveBeenCalledTimes(2));
		expect(gw.replacePermissionOverrides.mock.calls[1]![1]).toMatchObject({
			overrides_version: 'v7'
		});
	});

	it('a refusal that names no field becomes one line on the grants field', async () => {
		gw.replacePermissionOverrides.mockRejectedValue(new ValidationError({}, 422));
		open();
		save();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain(en.form.errors.permissionNamesInvalid)
		);
	});

	it('errors.revoked = [also_granted] reads as a sentence and names the permissions in both lists', async () => {
		gw.replacePermissionOverrides.mockRejectedValue(
			new ValidationError({ revoked: 'also_granted' }, 422)
		);
		open();
		const [grants, revokes] = tags();
		addTag(grants!, 'crm.leads.reassign');
		addTag(revokes!, 'crm.leads.reassign');
		save();
		await vi.waitFor(() =>
			expect(document.body.textContent).toContain(
				'A permission cannot be both granted and revoked.'
			)
		);
		expect(document.body.textContent).toContain(
			'Listed as both granted and revoked: crm.leads.reassign.'
		);
		expect(document.body.textContent).not.toContain('also_granted');
	});
});

describe('RoleAssignmentDrawer', () => {
	const roles = [
		role('r1', 'Sales'),
		role('r2', 'Admin', { is_system_default: true, is_super_admin: true }),
		role('r3', 'Support')
	];
	function open(user = fakeUser(1, { role_ids: ['r1', 'r2'] })) {
		const props = reactiveProps<ComponentProps<typeof RoleAssignmentDrawer>>({
			open: true,
			user,
			roleList: roles,
			onOpenChange
		});
		component = mount(RoleAssignmentDrawer, { target, props });
		flushSync();
	}
	const list = (name: string) =>
		[...document.querySelectorAll(`ul[aria-label="${name}"] li`)].map((li) => li.textContent);

	// F1-M2 / F1-M3: the sheet's live copy is the member's detail, keyed by membership_id, read only while open,
	// and re-read when the sheet opens (a cached detail older than the row it opened on must not win).
	it("reads the member's detail by membership_id, fresh on open", () => {
		open();
		const options = h.queryOptions.at(-1)!();
		expect(options).toMatchObject({
			queryKey: usersKeys.detail('m1'),
			enabled: true,
			staleTime: 0
		});
	});

	it('a detail cached seconds ago is read again when the sheet opens, so a fresher row is never shadowed', async () => {
		const { QueryObserver } = await import('@tanstack/svelte-query');
		const { createQueryClient } = await import('#lib/api/query-client.ts');
		const client = createQueryClient();
		client.setQueryData(usersKeys.detail('m1'), { membership_id: 'm1', stale: 'cached' });
		open();
		const queryFn = vi.fn(() => Promise.resolve({ membership_id: 'm1', stale: 'fresh' }));
		const opened = {
			...h.queryOptions.at(-1)!(),
			queryKey: usersKeys.detail('m1'),
			queryFn
		};
		// the sheets are always mounted: the observer lives on while closed (key detail(''), disabled), and opening
		// only changes its key. That is the path `refetchOnMount` never sees.
		const observer = new QueryObserver(client, {
			...opened,
			queryKey: usersKeys.detail(''),
			enabled: false
		});
		const unsubscribe = observer.subscribe(() => {});
		expect(queryFn).not.toHaveBeenCalled();
		observer.setOptions(opened);
		await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
		unsubscribe();
		client.clear();
	});

	it('reads nothing while the sheet is closed', () => {
		const props = reactiveProps<ComponentProps<typeof RoleAssignmentDrawer>>({
			open: false,
			user: fakeUser(1),
			roleList: roles,
			onOpenChange
		});
		component = mount(RoleAssignmentDrawer, { target, props });
		flushSync();
		expect(h.queryOptions.at(-1)!()).toMatchObject({ enabled: false });
	});

	it('lists the assigned and the available roles for this member', () => {
		open();
		expect(document.body.textContent).toContain('Roles for User1 Test');
		expect(list('Assigned roles')).toHaveLength(2);
		expect(list('Available roles')).toHaveLength(1);
		expect(list('Available roles')[0]).toContain('Support');
		expect(list('Assigned roles').join()).toContain('System');
	});

	it('Assign sends the role for this membership', async () => {
		gw.assignRole.mockResolvedValue(undefined);
		open();
		press('Assign').click();
		await vi.waitFor(() => expect(gw.assignRole).toHaveBeenCalledWith('m1', { role_id: 'r3' }));
	});

	// F1: the list page opens the sheet on the row it was clicked on (a snapshot). The change must show
	// without closing: the sheet follows the member's detail read, which the mutation refreshes.
	it('Assign then Revoke: the sheet follows the refreshed member, not the row it opened with', async () => {
		gw.assignRole.mockResolvedValue(undefined);
		gw.revokeRole.mockResolvedValue(undefined);
		const before = fakeUser(1, { role_ids: ['r1'] });
		h.detail = before; // the detail read the sheet opens on
		vi.spyOn(h.qc, 'invalidateQueries').mockImplementation(() => {
			// what the refetch after the invalidation lands: Go applied the change
			h.live.v = { ...before, role_ids: ['r1', 'r3'] };
			return Promise.resolve();
		});
		open(before);
		expect(list('Assigned roles')).toHaveLength(1);

		press('Assign').click();
		await vi.waitFor(() => expect(list('Assigned roles')).toHaveLength(2));
		expect(list('Assigned roles').join()).toContain('Support');
		expect(list('Available roles')).toHaveLength(1);

		vi.mocked(h.qc.invalidateQueries).mockImplementation(() => {
			h.live.v = { ...before, role_ids: [] };
			return Promise.resolve();
		});
		press('Revoke').click();
		await vi.waitFor(() => expect(gw.revokeRole).toHaveBeenCalled());
		await vi.waitFor(() => expect(document.body.textContent).toContain('No roles assigned.'));
	});

	it('Revoke sends the role; the system default role is Protected, with no button', async () => {
		gw.revokeRole.mockResolvedValue(undefined);
		open();
		expect(document.body.textContent).toContain('Protected');
		expect(
			[...document.querySelectorAll('button')].filter((b) => b.textContent?.includes('Revoke'))
		).toHaveLength(1);
		press('Revoke').click();
		await vi.waitFor(() => expect(gw.revokeRole).toHaveBeenCalledWith('m1', 'r1'));
	});

	it('without the permissions, neither Assign nor Revoke is offered', () => {
		h.held = [];
		open();
		expect(
			[...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Assign'))
		).toBe(false);
		expect(
			[...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Revoke'))
		).toBe(false);
	});

	it.each([
		['403', () => new AuthError(403), "You don't have permission to assign roles."],
		['404', () => new NotFoundError('/v1/users/m1/roles'), 'This role or user no longer exists.'],
		['409', () => new ConflictError(), 'This role is already assigned.']
	])('an assign answered %s shows its own line', async (_s, make, line) => {
		gw.assignRole.mockRejectedValue(make());
		open();
		press('Assign').click();
		await vi.waitFor(() => expect(document.body.textContent).toContain(line));
	});

	it.each([
		['403', () => new AuthError(403), "You don't have permission to revoke roles."],
		[
			'409',
			() => new ConflictError(),
			"This role can't be revoked while it's the user's last permission source."
		]
	])('a revoke answered %s shows its own line', async (_s, make, line) => {
		gw.revokeRole.mockRejectedValue(make());
		open();
		press('Revoke').click();
		await vi.waitFor(() => expect(document.body.textContent).toContain(line));
	});

	it('an error with no status line falls back to a sentence that names the action', async () => {
		gw.assignRole.mockRejectedValue(new ApiError(500));
		open();
		press('Assign').click();
		await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());
	});
});
