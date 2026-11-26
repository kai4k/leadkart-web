import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	deactivateRole,
	grantRolePermission,
	listRoles,
	reactivateRole,
	replaceRolePermissions,
	revokeRolePermission,
	setRoleParent,
	updateRole
} from '#lib/features/roles/api.ts';

afterEach(() => vi.unstubAllGlobals());

describe('roles gateway', () => {
	// ADR 0074: a role write answers the role as GET returns it, or 204 when the caller cannot read it
	const gwRole = {
		id: '00000000-0000-4000-8000-00000000010b',
		tenant_id: '00000000-0000-4000-8000-000000000001',
		name: 'Sales Lead',
		hierarchy_level: 5,
		permissions: [],
		is_active: true,
		is_system_default: false,
		is_super_admin: false,
		created_at: '2026-01-01T00:00:00Z'
	};
	describe.each([
		['updateRole', () => updateRole('r1', { name: 'Sales' }), 'PATCH', '/api/v1/roles/r1'],
		[
			'replaceRolePermissions',
			() => replaceRolePermissions('r1', { permissions: [] }),
			'PUT',
			'/api/v1/roles/r1/permissions'
		],
		[
			'grantRolePermission',
			() => grantRolePermission('r1', { permission: 'crm.leads.read' }),
			'POST',
			'/api/v1/roles/r1/permissions/grant'
		],
		[
			'revokeRolePermission',
			() => revokeRolePermission('r1', { permission: 'crm.leads.read' }),
			'POST',
			'/api/v1/roles/r1/permissions/revoke'
		],
		[
			'setRoleParent',
			() => setRoleParent('r1', { parent_role_id: null }),
			'PATCH',
			'/api/v1/roles/r1/parent'
		]
	])('%s', (_name, call, method, path) => {
		const reply = (res: Response) => {
			const fetchMock = vi.fn().mockResolvedValue(res);
			vi.stubGlobal('fetch', fetchMock);
			return fetchMock;
		};
		it('200: the role, parsed', async () => {
			const fetchMock = reply(
				new Response(JSON.stringify(gwRole), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			);
			await expect(call()).resolves.toMatchObject({ id: gwRole.id, name: 'Sales Lead' });
			expect(fetchMock.mock.calls[0]![0]).toBe(path);
			expect(fetchMock.mock.calls[0]![1].method).toBe(method);
		});
		it('204: null, not a SchemaError', async () => {
			reply(new Response(null, { status: 204 }));
			await expect(call()).resolves.toBeNull();
		});
	});

	describe('listRoles', () => {
		const listing = { roles: [gwRole], status_counts: { active: 1, inactive: 2 } };
		const reply = () => {
			const fetchMock = vi.fn().mockResolvedValue(
				new Response(JSON.stringify(listing), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			);
			vi.stubGlobal('fetch', fetchMock);
			return fetchMock;
		};
		it('asks for the active roles by default: no status in the path', async () => {
			const fetchMock = reply();
			await expect(listRoles()).resolves.toMatchObject({ status_counts: { inactive: 2 } });
			expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/roles');
		});
		it('names the status Go lists (inactive, all)', async () => {
			const fetchMock = reply();
			await listRoles({ status: 'inactive' });
			expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/roles?status=inactive');
		});
	});

	describe('reactivateRole', () => {
		it('POSTs /v1/roles/{id}/reactivate and returns the role; 204 is null', async () => {
			const fetchMock = vi.fn().mockResolvedValueOnce(
				new Response(JSON.stringify(gwRole), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			);
			vi.stubGlobal('fetch', fetchMock);
			await expect(reactivateRole('r1')).resolves.toMatchObject({ id: gwRole.id });
			const [url, init] = fetchMock.mock.calls[0]!;
			expect(url).toBe('/api/v1/roles/r1/reactivate');
			expect(init.method).toBe('POST');
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
			await expect(reactivateRole('r1')).resolves.toBeNull();
		});
	});

	describe('deactivateRole ("Delete" on screen)', () => {
		const role = {
			id: '00000000-0000-4000-8000-00000000010b',
			tenant_id: '00000000-0000-4000-8000-000000000001',
			name: 'Sales Lead',
			hierarchy_level: 5,
			permissions: ['crm.leads.view'],
			is_active: false,
			is_system_default: false,
			is_super_admin: false,
			created_at: '2026-01-01T00:00:00Z'
		};
		const answer = (body: unknown, status = 200) =>
			vi.fn().mockImplementation(() =>
				Promise.resolve(
					new Response(body === null ? null : JSON.stringify(body), {
						status,
						headers: { 'content-type': 'application/json' }
					})
				)
			);

		it('POSTs /v1/roles/{id}/deactivate and returns the updated role', async () => {
			const fetchMock = answer(role);
			vi.stubGlobal('fetch', fetchMock);
			await expect(deactivateRole('r1')).resolves.toMatchObject({ id: role.id, is_active: false });
			const [url, init] = fetchMock.mock.calls[0]!;
			expect(url).toBe('/api/v1/roles/r1/deactivate');
			expect(init.method).toBe('POST');
			expect(JSON.parse(init.body)).toEqual({});
		});

		it('204 (the caller cannot read the role it just made inactive) is a success with nothing to show', async () => {
			vi.stubGlobal('fetch', answer(null, 204));
			await expect(deactivateRole('r1')).resolves.toBeNull();
		});

		it('encodes the id as one path segment', async () => {
			const fetchMock = answer(role);
			vi.stubGlobal('fetch', fetchMock);
			await deactivateRole('a/b');
			expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/roles/a%2Fb/deactivate');
		});

		it('refuses a body that is not a role (the response is parsed against the schema)', async () => {
			vi.stubGlobal('fetch', answer({ ok: true }));
			await expect(deactivateRole('r1')).rejects.toThrow();
		});
	});
});
