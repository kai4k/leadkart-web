import { SchemaError, ValidationError } from '#lib/api/api-errors.ts';
import { getListErrorMessage } from '#lib/api/error-messages.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	activateTenant,
	listTenantsPage,
	registerTenant,
	suspendTenant
} from '#lib/features/operator/tenants/api.ts';

import { fakeTenant } from '../../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

describe('the company list asks Go for status, search and counts (C3-3)', () => {
	const page = (body: object) =>
		vi.fn().mockResolvedValue(
			new Response(JSON.stringify(body), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);

	it('sends status, q and the cursor, and answers the page with the first page counts', async () => {
		const fetchMock = page({
			tenants: [],
			has_more: true,
			next_cursor: 'c3',
			status_counts: { active: 4, suspended: 1, pending: 2 }
		});
		vi.stubGlobal('fetch', fetchMock);
		const out = await listTenantsPage({ status: 'suspended', q: 'sun', cursor: 'c2' });
		const url = new URL(fetchMock.mock.calls[0]![0] as string, 'http://x');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			status: 'suspended',
			q: 'sun',
			cursor: 'c2'
		});
		// the counts ride the page as its meta: the list pane reads its chips from the list it holds (RW4-M1)
		expect(out).toEqual({
			items: [],
			has_more: true,
			next_cursor: 'c3',
			meta: { active: 4, suspended: 1, pending: 2 }
		});
	});

	it('asks for nothing it was not given', async () => {
		const fetchMock = page({ tenants: [], has_more: false });
		vi.stubGlobal('fetch', fetchMock);
		const out = await listTenantsPage({});
		expect(new URL(fetchMock.mock.calls[0]![0] as string, 'http://x').search).toBe('');
		expect(out.meta).toBeUndefined();
	});
});

describe('operator tenants gateway', () => {
	// ADR 0074: a lifecycle write answers the tenant as GET returns it, or 204 when the caller cannot read it
	it('lifecycle mutations resolve null on 204', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
		vi.stubGlobal('fetch', fetchMock);
		await expect(suspendTenant('t1', { reason: 'abuse' })).resolves.toBeNull();
		await expect(activateTenant('t1')).resolves.toBeNull();
		expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
			'/api/v1/tenants/t1/suspend',
			'/api/v1/tenants/t1/activate'
		]);
	});

	it('lifecycle mutations answer the tenant on 200, parsed', async () => {
		const tenantBody = fakeTenant({
			id: '00000000-0000-4000-8000-000000000001',
			slug: 'acme',
			status: 'suspended'
		});
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation(() =>
				Promise.resolve(
					new Response(JSON.stringify(tenantBody), {
						status: 200,
						headers: { 'content-type': 'application/json' }
					})
				)
			)
		);
		await expect(suspendTenant('t1', { reason: 'abuse' })).resolves.toMatchObject({
			slug: 'acme',
			status: 'suspended'
		});
		await expect(activateTenant('t1')).resolves.toMatchObject({ slug: 'acme' });
	});

	it('one tenant that breaks the contract fails the whole list with a typed contract error the page can name', async () => {
		// a tenant Go could not send when its minimum length is 0: the contract check must name that field
		const tenant = (id: string, minLength: number) => {
			const t = fakeTenant({ id, status: 'active' });
			return { ...t, password_policy: { ...t.password_policy, min_length: minLength } };
		};
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation(() =>
				Promise.resolve(
					new Response(
						JSON.stringify({
							tenants: [
								tenant('00000000-0000-4000-8000-000000000001', 8),
								tenant('00000000-0000-4000-8000-000000000002', 0)
							]
						}),
						{ status: 200, headers: { 'content-type': 'application/json' } }
					)
				)
			)
		);
		const err = await listTenantsPage({}).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(SchemaError);
		expect((err as SchemaError).issues.some((i) => i.path.includes('min_length'))).toBe(true);
		// What the list's error surface shows: the server's answer could not be read.
		expect(getListErrorMessage(err, 'tenants')).toMatch(
			/server sent data this page does not understand/i
		);
	});

	it("Go's field-less 422 password_breached lands on the first admin's password field (review PSR-M6)", async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue(
				new Response(JSON.stringify({ error: 'password_breached', message: 'x' }), {
					status: 422,
					headers: { 'content-type': 'application/json' }
				})
			)
		);
		const err = await registerTenant({
			slug: 'acme',
			legal_name: 'Acme Pharma Pvt Ltd',
			display_name: 'Acme',
			admin_email: 'aman@acme.in',
			admin_password: 'Aman@2026',
			admin_first_name: 'Aman',
			admin_last_name: 'Verma'
		}).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ValidationError);
		expect((err as ValidationError).fields).toEqual({ admin_password: 'password_breached' });
	});
});
