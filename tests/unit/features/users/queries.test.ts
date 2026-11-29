import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
// Real mutation machinery against a real QueryClient; only the context lookup and the Svelte
// binding are replaced.
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
const toastMock = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('#lib/components/ui/index.ts', () => ({ toast: toastMock }));
const gw = vi.hoisted(() => ({
	createUser: vi.fn(),
	deactivateUser: vi.fn(),
	reactivateUser: vi.fn(),
	assignRole: vi.fn(),
	revokeRole: vi.fn(),
	replacePermissionOverrides: vi.fn(),
	assignManager: vi.fn(),
	removeManager: vi.fn(),
	transferReports: vi.fn(),
	getMemberNames: vi.fn()
}));
vi.mock('#lib/features/users/api.ts', () => gw);
vi.mock('#lib/features/users/api', () => gw);
const roleGw = vi.hoisted(() => ({
	updateRole: vi.fn(),
	replaceRolePermissions: vi.fn(),
	deactivateRole: vi.fn(),
	reactivateRole: vi.fn(),
	setRoleParent: vi.fn()
}));
vi.mock('#lib/features/roles/api.ts', () => roleGw);
vi.mock('#lib/features/roles/api', () => roleGw);
vi.mock('#lib/features/permission-requests/api.ts', () => ({}));
vi.mock('#lib/features/permission-requests/api', () => ({}));

import { createPermissionRequestMutation } from '#lib/features/permission-requests/queries.ts';
import {
	assignManagerMutation,
	assignRoleMutation,
	createUserMutation,
	removeManagerMutation,
	replacePermissionOverridesMutation,
	revokeRoleMutation,
	deactivateUserMutation,
	reactivateUserMutation,
	resolveMemberNames,
	transferReportsMutation
} from '#lib/features/users/queries.ts';
import {
	deactivateRoleMutation,
	reactivateRoleMutation,
	replaceRolePermissionsMutation,
	setRoleParentMutation,
	updateRoleMutation
} from '#lib/features/roles/queries.ts';

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});

describe('member writes: the answer is the refetch (ADR 0074), 204 re-reads', () => {
	const member = { membership_id: 'm1', first_name: 'Ada' };
	type Row = MutationObserver<unknown, Error, never>;
	const run = (m: unknown, vars: unknown) => (m as Row).mutate(vars as never);

	it.each([
		['deactivate', () => deactivateUserMutation(), gw.deactivateUser, { id: 'm1', reason: 'x' }],
		['reactivate', () => reactivateUserMutation(), gw.reactivateUser, 'm1'],
		['assignRole', () => assignRoleMutation(), gw.assignRole, { id: 'm1', roleId: 'r1' }],
		['revokeRole', () => revokeRoleMutation(), gw.revokeRole, { id: 'm1', roleId: 'r1' }],
		[
			'replacePermissionOverrides',
			() => replacePermissionOverridesMutation(),
			gw.replacePermissionOverrides,
			{ id: 'm1', body: { overrides_version: 'v1', granted: [], revoked: [] } }
		],
		[
			'assignManager',
			() => assignManagerMutation(),
			gw.assignManager,
			{ id: 'm1', managerId: 'm2' }
		],
		['removeManager', () => removeManagerMutation(), gw.removeManager, 'm1']
	])(
		'%s: the member is written into its detail, which is not refetched',
		async (_n, make, gwFn, vars) => {
			gwFn.mockResolvedValue(member);
			await run(make(), vars);
			expect(h.qc.getQueryData(['users', 'detail', 'm1'])).toEqual(member);
			expect(invalidated).not.toContainEqual(['users', 'detail', 'm1']);
		}
	);

	it.each([
		['deactivate', () => deactivateUserMutation(), gw.deactivateUser, { id: 'm1', reason: 'x' }],
		['assignRole', () => assignRoleMutation(), gw.assignRole, { id: 'm1', roleId: 'r1' }],
		['removeManager', () => removeManagerMutation(), gw.removeManager, 'm1']
	])('%s answered 204 (null): the detail is invalidated instead', async (_n, make, gwFn, vars) => {
		gwFn.mockResolvedValue(null);
		await run(make(), vars);
		expect(h.qc.getQueryData(['users', 'detail', 'm1'])).toBeUndefined();
		expect(invalidated).toContainEqual(['users', 'detail', 'm1']);
	});
});

describe('the "manager left" read is asked again only by a write that can move it (429: one read per resource)', () => {
	type Row = MutationObserver<unknown, Error, never>;
	const run = (m: unknown, vars: unknown) => (m as Row).mutate(vars as never);
	const LEAVERS = ['users', 'leaver-reports'];

	it.each([
		['assignRole', () => assignRoleMutation(), gw.assignRole, { id: 'm1', roleId: 'r1' }],
		['revokeRole', () => revokeRoleMutation(), gw.revokeRole, { id: 'm1', roleId: 'r1' }]
	])(
		'%s leaves it alone (a role does not change who reports to a leaver)',
		async (_n, make, gwFn, vars) => {
			gwFn.mockResolvedValue(null);
			await run(make(), vars);
			expect(invalidated).toContainEqual(['users', 'list']);
			expect(invalidated).not.toContainEqual(LEAVERS);
		}
	);

	it('adding a member leaves it alone (a new member has an active manager)', async () => {
		gw.createUser.mockResolvedValue({ id: 'm9' });
		const m = createUserMutation();
		await run(m, { take: () => ({}) });
		expect(invalidated).not.toContainEqual(LEAVERS);
	});

	it.each([
		['deactivate', () => deactivateUserMutation(), gw.deactivateUser, { id: 'm1', reason: 'x' }],
		['reactivate', () => reactivateUserMutation(), gw.reactivateUser, 'm1'],
		[
			'transferReports',
			() => transferReportsMutation(),
			gw.transferReports,
			{ id: 'm1', reason: 'x' }
		],
		[
			'assignManager',
			() => assignManagerMutation(),
			gw.assignManager,
			{ id: 'm1', managerId: 'm2' }
		],
		['removeManager', () => removeManagerMutation(), gw.removeManager, 'm1']
	])('%s re-reads it', async (_n, make, gwFn, vars) => {
		gwFn.mockResolvedValue(null);
		await run(make(), vars);
		expect(invalidated).toContainEqual(LEAVERS);
	});
});

describe('mutations invalidate the keys they change (real QueryClient)', () => {
	it('deactivate: detail + list, errors stay inline', async () => {
		gw.deactivateUser.mockResolvedValue(null);
		const m = deactivateUserMutation() as unknown as MutationObserver<
			void,
			Error,
			{ id: string; reason: string }
		>;
		await m.mutate({ id: 'm1', reason: 'x' });
		expect(invalidated).toEqual([
			['users', 'list'],
			['users', 'membership-search'],
			['users', 'names'],
			['users', 'leaver-reports'],
			['users', 'detail', 'm1']
		]);
		gw.deactivateUser.mockRejectedValue(new Error('no'));
		await m.mutate({ id: 'm1', reason: 'x' }).catch(() => {});
		expect(
			h.qc
				.getMutationCache()
				.getAll()
				.every((x) => x.meta?.skipErrorToast === true)
		).toBe(true);
	});
	it('reactivate: detail + list', async () => {
		gw.reactivateUser.mockResolvedValue(null);
		const m = reactivateUserMutation() as unknown as MutationObserver<void, Error, string>;
		await m.mutate('m1');
		expect(invalidated).toEqual([
			['users', 'list'],
			['users', 'membership-search'],
			['users', 'names'],
			['users', 'leaver-reports'],
			['users', 'detail', 'm1']
		]);
	});
});

describe('a status change re-asks the names on screen (RW3-I3: "(left)" follows the member)', () => {
	type Row = MutationObserver<unknown, Error, never>;
	const run = (m: unknown, vars: unknown) => (m as Row).mutate(vars as never);
	const ravi = { first_name: 'Ravi', last_name: 'Kumar', status: 'active' };

	it.each([
		['deactivate', () => deactivateUserMutation(), gw.deactivateUser, { id: 'm1', reason: 'x' }],
		['reactivate', () => reactivateUserMutation(), gw.reactivateUser, 'm1'],
		[
			'transfer reports',
			() => transferReportsMutation(),
			gw.transferReports,
			{ id: 'm1', reason: 'x' }
		]
	])('%s: the next names read asks Go again', async (_n, make, gwFn, vars) => {
		vi.mocked(h.qc.invalidateQueries).mockRestore();
		h.qc.setQueryData(['users', 'names', 'id', 'm1'], ravi);
		gw.getMemberNames.mockResolvedValue(new Map([['m1', { ...ravi, status: 'inactive' }]]));
		await resolveMemberNames(h.qc, ['m1']);
		expect(gw.getMemberNames).not.toHaveBeenCalled();

		gwFn.mockResolvedValue(null);
		await run(make(), vars);
		const names = await resolveMemberNames(h.qc, ['m1']);
		expect(gw.getMemberNames).toHaveBeenCalledWith(['m1'], undefined);
		expect(names.get('m1')?.status).toBe('inactive');
	});
});

describe('roles mutations (real QueryClient)', () => {
	type M<V> = MutationObserver<void, Error, V>;
	const role = { id: 'r1', name: 'Sales' };
	it.each([
		['update', () => updateRoleMutation(), roleGw.updateRole, { id: 'r1', req: {} }],
		[
			'replace permissions',
			() => replaceRolePermissionsMutation(),
			roleGw.replaceRolePermissions,
			{ id: 'r1', permissions: [] }
		],
		[
			'set parent',
			() => setRoleParentMutation(),
			roleGw.setRoleParent,
			{ id: 'r1', parent_role_id: null }
		]
	])(
		'%s: the role fills its detail (no refetch of it); the list is re-read',
		async (_n, make, gwFn, vars) => {
			gwFn.mockResolvedValue(role);
			await (make() as unknown as M<never>).mutate(vars as never);
			expect(h.qc.getQueryData(['roles', 'detail', 'r1'])).toEqual(role);
			expect(invalidated).toEqual([['roles', 'list']]);
		}
	);
	it.each([
		['update', () => updateRoleMutation(), roleGw.updateRole, { id: 'r1', req: {} }],
		[
			'set parent',
			() => setRoleParentMutation(),
			roleGw.setRoleParent,
			{ id: 'r1', parent_role_id: null }
		]
	])('%s answered 204: the detail and the list are both re-read', async (_n, make, gwFn, vars) => {
		gwFn.mockResolvedValue(null);
		await (make() as unknown as M<never>).mutate(vars as never);
		expect(h.qc.getQueryData(['roles', 'detail', 'r1'])).toBeUndefined();
		expect(invalidated).toEqual([
			['roles', 'list'],
			['roles', 'detail', 'r1']
		]);
	});
	// a role changes status: it moves between the active and inactive listings and their counts, so every
	// listing is re-read (one prefix) and the role fills its own detail
	it.each([
		['deactivate', () => deactivateRoleMutation(), roleGw.deactivateRole, false],
		['reactivate', () => reactivateRoleMutation(), roleGw.reactivateRole, true]
	])(
		'%s: the answer fills the detail; every listing is re-read',
		async (_n, make, gwFn, active) => {
			const answered = { id: 'r1', name: 'Sales', is_active: active };
			gwFn.mockResolvedValue(answered);
			await (make() as unknown as M<string>).mutate('r1');
			expect(gwFn).toHaveBeenCalledWith('r1');
			expect(h.qc.getQueryData(['roles', 'detail', 'r1'])).toEqual(answered);
			expect(invalidated).toEqual([['roles', 'list']]);
		}
	);
	it('deactivate answered 204 (the caller cannot read the role): the detail is re-read too', async () => {
		roleGw.deactivateRole.mockResolvedValue(null);
		await (deactivateRoleMutation() as unknown as M<string>).mutate('r1');
		expect(invalidated).toEqual([
			['roles', 'list'],
			['roles', 'detail', 'r1']
		]);
	});
});

describe('m1: hooks whose consumer renders the error itself skip the global toast', () => {
	const skips = (m: unknown) =>
		(m as { options: { meta?: { skipErrorToast?: boolean } } }).options.meta?.skipErrorToast ===
		true;
	it.each([
		['createUser', () => createUserMutation(), true],
		['assignRole', () => assignRoleMutation(), true],
		['revokeRole', () => revokeRoleMutation(), true],
		['replacePermissionOverrides', () => replacePermissionOverridesMutation(), true],
		['assignManager', () => assignManagerMutation(), true],
		['removeManager (drawer)', () => removeManagerMutation({ inlineErrors: true }), true],
		['removeManager (detail tab shows nothing)', () => removeManagerMutation(), false],
		['reactivate (row action shows nothing)', () => reactivateUserMutation(), false],
		['updateRole', () => updateRoleMutation(), true],
		['replaceRolePermissions', () => replaceRolePermissionsMutation(), true],
		['setRoleParent', () => setRoleParentMutation(), true],
		['deactivateRole', () => deactivateRoleMutation(), true],
		['reactivateRole', () => reactivateRoleMutation(), true],
		['createPermissionRequest', () => createPermissionRequestMutation(), true]
	])('%s', (_n, make, expected) => {
		expect(skips(make())).toBe(expected);
	});
});
