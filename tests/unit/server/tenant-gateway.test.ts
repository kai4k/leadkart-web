/**
 * The tenant feature's server gateway: the one place that knows Go's /v1/tenants/{id} paths,
 * parses the response with the generated schema, and sends the FULL-REPLACE PATCH bodies.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { error } from '@sveltejs/kit';

const goFetch = vi.hoisted(() => vi.fn());
vi.mock('#lib/server/go-fetch.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goFetch
}));

import {
	loadTenant,
	ownTenantId,
	patchTenant,
	tenantConflictVersion,
	TENANT_SECTIONS,
	type TenantSection
} from '#lib/features/tenant/tenant-server-gateway.ts';
import { fakeTenant } from '../../support/fake/vitest.ts';
import { cookiesFrom } from '../../support/server-event-fakes.ts';

const TENANT = fakeTenant({
	id: '00000000-0000-4000-8000-000000000001',
	version: 3,
	slug: 'acme',
	legal_name: 'Acme Pharma',
	display_name: 'Acme',
	status: 'active'
});
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const cookies = cookiesFrom({ get: () => 'tok' });
const ID = TENANT.id;

beforeEach(() => {
	goFetch.mockReset();
});

describe('loadTenant', () => {
	it('GETs /v1/tenants/{id}, parses with the generated schema and returns the tenant', async () => {
		goFetch.mockResolvedValue(json(TENANT));
		const r = await loadTenant(cookies, ID);
		expect(r).toMatchObject({ status: 'ok', tenant: { slug: 'acme' } });
		expect(goFetch).toHaveBeenCalledWith(cookies, `/v1/tenants/${ID}`, { scoped: true });
	});

	it('own-tenant callers can opt out of the operator scope header', async () => {
		goFetch.mockResolvedValue(json(TENANT));
		await loadTenant(cookies, ID, { scoped: false });
		expect(goFetch).toHaveBeenCalledWith(cookies, `/v1/tenants/${ID}`, { scoped: false });
	});

	it('a 404 is a result, not an exception (the scope layout clears its cookie on it)', async () => {
		goFetch.mockResolvedValue(json({ error: 'not_found' }, 404));
		expect(await loadTenant(cookies, ID)).toEqual({ status: 'not_found' });
	});

	it('any other non-2xx is an error page with Go status', async () => {
		goFetch.mockResolvedValue(json({ error: 'forbidden' }, 403));
		await expect(loadTenant(cookies, ID)).rejects.toMatchObject({ status: 403 });
	});

	// Go's per-member rate limit: the settings page is the app's own 429 with Go's wait, not a fault
	it("a 429 is the app's 429 with Go's wait", async () => {
		goFetch.mockResolvedValue(
			new Response(JSON.stringify({ error: 'rate_limited' }), {
				status: 429,
				headers: { 'content-type': 'application/json', 'retry-after': '4' }
			})
		);
		await expect(loadTenant(cookies, ID)).rejects.toMatchObject({
			status: 429,
			body: { message: 'Too many requests', retryAfterSeconds: 4 }
		});
	});

	// nothing reads a refused answer's body: left unread it holds the connection until garbage collection
	it.each([404, 403, 429, 500])('cancels the unread body when Go says %i', async (status) => {
		const cancel = vi.fn(() => Promise.resolve());
		goFetch.mockResolvedValue({ ok: false, status, headers: new Headers(), body: { cancel } });
		await loadTenant(cookies, ID).catch(() => {});
		expect(cancel).toHaveBeenCalledTimes(1);
	});

	it('a body that is not the contract is a 502, never cast and passed on', async () => {
		goFetch.mockResolvedValue(json({ id: 'not-a-uuid' }));
		await expect(loadTenant(cookies, ID)).rejects.toMatchObject({ status: 502 });
	});

	it('a stalled Go is a 504', async () => {
		goFetch.mockImplementation(() => {
			throw new DOMException('slow', 'TimeoutError');
		});
		await expect(loadTenant(cookies, ID)).rejects.toMatchObject({ status: 504 });
	});

	it('lets an error()/redirect() thrown by goFetch through', async () => {
		goFetch.mockImplementation(() => {
			throw error(503, 'renew');
		});
		await expect(loadTenant(cookies, ID)).rejects.toMatchObject({ status: 503 });
	});
});

describe('ownTenantId', () => {
	it('is the access token principal tenant, and sends a signed-out caller to /signin', () => {
		expect(() => ownTenantId(cookiesFrom({ get: () => undefined }))).toThrowError(
			expect.objectContaining({ status: 303, location: '/signin' })
		);
	});
});

/** One full body per section: every field Go requires, blank as ''. */
const FULL_BODIES: {
	[S in TenantSection]: { sent: Parameters<typeof patchTenant<S>>[3]; keys: string[] };
} = {
	profile: {
		sent: { legal_name: 'Acme', display_name: 'A' },
		keys: ['legal_name', 'display_name']
	},
	statutory: {
		sent: { gst_number: '', pan_number: '' },
		keys: ['gst_number', 'pan_number']
	},
	'admin-contact': {
		sent: {
			phone: '',
			address: { street: '', city: '', district: '', state: '', state_code: '', pincode: '' }
		},
		keys: ['phone', 'address']
	},
	settings: {
		sent: {
			password_policy: {
				min_length: 12,
				require_uppercase: true,
				require_lowercase: false,
				require_digit: true,
				require_symbol: false,
				max_failed_attempts: 5,
				lockout_minutes: 15
			}
		},
		keys: ['password_policy']
	},
	'display-preferences': {
		sent: { locale: '', time_zone: '', date_format: '', currency: '' },
		keys: ['locale', 'time_zone', 'date_format', 'currency']
	}
};

describe('patchTenant and the version the form was loaded at (C5-1)', () => {
	it('sends expected_version beside the section fields when the form carries one', async () => {
		goFetch.mockResolvedValue(new Response(null, { status: 204 }));
		await patchTenant(cookies, ID, 'profile', { legal_name: 'A', display_name: 'B' }, 7);
		const [, , init] = goFetch.mock.calls[0] as [unknown, string, Record<string, unknown>];
		expect(JSON.parse(init.body as string)).toEqual({
			legal_name: 'A',
			display_name: 'B',
			expected_version: 7
		});
	});

	it('leaves it out without one: Go then writes last-write-wins', async () => {
		goFetch.mockResolvedValue(new Response(null, { status: 204 }));
		await patchTenant(cookies, ID, 'profile', { legal_name: 'A', display_name: 'B' });
		const [, , init] = goFetch.mock.calls[0] as [unknown, string, Record<string, unknown>];
		expect(JSON.parse(init.body as string)).not.toHaveProperty('expected_version');
	});

	it('reads the version Go says is current from a 409 tenant_version_conflict', async () => {
		const conflict = new Response(
			JSON.stringify({ error: 'tenant_version_conflict', current_version: 9 }),
			{ status: 409 }
		);
		expect(await tenantConflictVersion(conflict)).toBe(9);
		expect(await tenantConflictVersion(new Response('{}', { status: 409 }))).toBeNull();
		expect(
			await tenantConflictVersion(
				new Response(JSON.stringify({ error: 'other', current_version: 9 }), { status: 409 })
			)
		).toBeNull();
	});
});

describe('patchTenant', () => {
	it.each(Object.keys(FULL_BODIES) as TenantSection[])(
		'%s: PATCHes the section path with every field, blank as an empty string',
		async (section) => {
			goFetch.mockResolvedValue(new Response(null, { status: 204 }));
			// A sparse input (what an old caller or a form without the field would send).
			const sparse =
				section === 'admin-contact'
					? { address: { street: '' } }
					: section === 'settings'
						? FULL_BODIES.settings.sent
						: {};
			// @ts-expect-error a sparse body on purpose: the gateway fills the missing fields
			const call = await patchTenant(cookies, ID, section, sparse);
			expect(call).toMatchObject({ ok: true });
			const [, path, init] = goFetch.mock.calls[0] as [unknown, string, Record<string, unknown>];
			expect(path).toBe(`/v1/tenants/${ID}/${section}`);
			expect(init.method).toBe('PATCH');
			expect(init.scoped).toBe(false);
			const body = JSON.parse(init.body as string) as Record<string, unknown>;
			expect(Object.keys(body).sort()).toEqual([...FULL_BODIES[section].keys].sort());
			for (const v of Object.values(body)) expect(v).not.toBeNull();
			if (section === 'admin-contact') {
				expect(Object.keys(body.address as object).sort()).toEqual(
					['city', 'district', 'pincode', 'state', 'state_code', 'street'].sort()
				);
				expect(body.phone).toBe('');
			}
			if (section !== 'settings' && section !== 'admin-contact') {
				for (const v of Object.values(body)) expect(v).toBe('');
			}
		}
	);

	it('sends a complete body unchanged', async () => {
		goFetch.mockResolvedValue(new Response(null, { status: 204 }));
		await patchTenant(cookies, ID, 'profile', FULL_BODIES.profile.sent);
		const init = goFetch.mock.calls[0]![2] as { body: string };
		expect(JSON.parse(init.body)).toEqual(FULL_BODIES.profile.sent);
	});

	it('keeps the form on an outage: the same failure the other form actions use', async () => {
		goFetch.mockImplementation(() => {
			throw new TypeError('fetch failed');
		});
		expect(await patchTenant(cookies, ID, 'profile', FULL_BODIES.profile.sent)).toEqual({
			ok: false,
			status: 502,
			key: 'auth.errors.upstreamUnavailable'
		});
	});

	it('hands a Go refusal back for the action to map', async () => {
		goFetch.mockResolvedValue(json({ error: 'forbidden' }, 403));
		const call = await patchTenant(cookies, ID, 'profile', FULL_BODIES.profile.sent);
		expect(call).toMatchObject({ ok: true });
		expect(call.ok && call.resp.status).toBe(403);
	});

	it('every section has a validating schema', () => {
		for (const s of Object.keys(FULL_BODIES) as TenantSection[]) {
			expect(TENANT_SECTIONS[s].schema.safeParse).toBeTypeOf('function');
		}
	});
});
