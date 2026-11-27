/**
 * The five tenant-settings actions: authorise (the exact permission Go's route needs) BEFORE any
 * write, validate, send the FULL body through the tenant gateway, map Go's answer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import { caps } from '../../support/go-personas.ts';

const goFetch = vi.hoisted(() => vi.fn());
const loadCapabilities = vi.hoisted(() => vi.fn());
vi.mock('#lib/server/go.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	goFetch
}));
vi.mock('#lib/server/capabilities.ts', () => ({ loadCapabilities }));
vi.mock('#lib/server/scope.ts', () => ({
	readOperatorScope: () => ({ state: 'none' }),
	scopeFingerprint: (r: { state: string }) => r.state
}));
vi.mock('#lib/api/jwt.ts', () => ({ decodeJwtPrincipal: () => ({ tenantId: 't-1' }) }));
vi.mock('#lib/server/cookies.ts', () => ({
	ACCESS_COOKIE: () => 'lk_access',
	sessionRenewalPending: () => false
}));

import { saveTenantSection } from '../../../src/routes/(app)/settings/tenant/_actions.ts';
import { TENANT_SECTION_PERMISSION } from '#lib/config/tenant-sections.ts';
import { actions as profile } from '../../../src/routes/(app)/settings/tenant/profile/+page.server.ts';
import { actions as statutory } from '../../../src/routes/(app)/settings/tenant/statutory/+page.server.ts';
import { actions as contact } from '../../../src/routes/(app)/settings/tenant/contact/+page.server.ts';
import { actions as preferences } from '../../../src/routes/(app)/settings/tenant/preferences/+page.server.ts';
import { actions as security } from '../../../src/routes/(app)/settings/tenant/security/+page.server.ts';

const cookies = { get: () => 'token' } as never;
const route = { id: '/(app)/settings/tenant/profile' };
// every section form posts the version it was loaded at (`TenantSectionForm`); `withVersion: false` models one that
// does not
const form = (fields: Record<string, string>, withVersion = true) =>
	({
		request: new Request('http://x/', {
			method: 'POST',
			body: new URLSearchParams({
				scope_context: 'none',
				...(withVersion ? { expected_version: '0' } : {}),
				...fields
			})
		}),
		cookies,
		route
	}) as never;
const run = (a: { default?: unknown }, fields: Record<string, string>, withVersion = true) =>
	(a.default as (e: never) => Promise<unknown>)(form(fields, withVersion));

interface SectionCase {
	name: string;
	actions: { default?: unknown };
	path: string;
	permission: string;
	fields: Record<string, string>;
	sent: unknown;
}
const SECTIONS: SectionCase[] = [
	{
		name: 'profile',
		actions: profile,
		path: '/v1/tenants/t-1/profile',
		permission: P.identityTenantsUpdate,
		fields: { legal_name: 'Acme Pharma', display_name: 'Acme' },
		sent: { legal_name: 'Acme Pharma', display_name: 'Acme' }
	},
	{
		name: 'statutory',
		actions: statutory,
		path: '/v1/tenants/t-1/statutory',
		permission: P.identityTenantsUpdate,
		fields: { gst_number: '27AAAPL1234C1Z1' },
		sent: { gst_number: '27AAAPL1234C1Z1', pan_number: '', drug_licence_number: '' }
	},
	{
		name: 'admin-contact',
		actions: contact,
		path: '/v1/tenants/t-1/admin-contact',
		permission: P.identityTenantsUpdate,
		fields: { phone: '+919999900000', 'address.pincode': '400076' },
		sent: {
			phone: '+919999900000',
			address: {
				street: '',
				city: '',
				district: '',
				state: '',
				state_code: '',
				pincode: '400076'
			}
		}
	},
	{
		name: 'display-preferences',
		actions: preferences,
		path: '/v1/tenants/t-1/display-preferences',
		permission: P.identityTenantsUpdate,
		fields: {
			locale: 'en-IN',
			time_zone: 'Asia/Kolkata',
			date_format: 'dd-MM-yyyy',
			currency: 'INR'
		},
		sent: { locale: 'en-IN', time_zone: 'Asia/Kolkata', date_format: 'dd-MM-yyyy', currency: 'INR' }
	},
	{
		name: 'settings',
		actions: security,
		path: '/v1/tenants/t-1/settings',
		permission: P.identityTenantsUpdateSettings,
		fields: {
			min_length: '12',
			require_uppercase: 'on',
			max_failed_attempts: '5',
			lockout_minutes: '15'
		},
		sent: {
			password_policy: {
				min_length: 12,
				require_uppercase: true,
				require_lowercase: false,
				require_digit: false,
				require_symbol: false,
				max_failed_attempts: 5,
				lockout_minutes: 15
			}
		}
	}
];

beforeEach(() => {
	goFetch.mockReset();
	loadCapabilities.mockReset();
});

describe.each(SECTIONS)('$name action', ({ actions, path, permission, fields, sent }) => {
	it('is refused without the exact permission, keeps the form, and makes no Go call', async () => {
		// Holds every OTHER tenant permission, and tenant.admin, but not the one this route needs.
		const others = Object.values(TENANT_SECTION_PERMISSION).filter((p) => p !== permission);
		loadCapabilities.mockResolvedValue(
			caps([P.identityTenantsView, 'tenant.admin', ...others.filter((p) => p !== permission)])
		);
		const r = await run(actions, fields);
		expect(r).toMatchObject({ status: 403, data: { formErrorKey: 'auth.errors.forbidden' } });
		expect(goFetch).not.toHaveBeenCalled();
	});

	it('holding it, PATCHes the full body at the section path', async () => {
		loadCapabilities.mockResolvedValue(caps([permission]));
		goFetch.mockResolvedValue(new Response(null, { status: 204 }));
		expect(await run(actions, fields)).toEqual({ success: true });
		expect(goFetch).toHaveBeenCalledTimes(1);
		const [, p, init] = goFetch.mock.calls[0] as [
			unknown,
			string,
			{ method: string; body: string }
		];
		expect(p).toBe(path);
		expect(init.method).toBe('PATCH');
		expect(JSON.parse(init.body)).toEqual({ ...(sent as object), expected_version: 0 });
	});
});

describe('the permission per section is what Go requires', () => {
	it('only the password policy needs update_settings', () => {
		expect(TENANT_SECTION_PERMISSION).toEqual({
			profile: 'identity.tenants.update',
			statutory: 'identity.tenants.update',
			'admin-contact': 'identity.tenants.update',
			'display-preferences': 'identity.tenants.update',
			settings: 'identity.tenants.update_settings'
		});
	});
});

describe('saveTenantSection answers', () => {
	const call = (payload = { legal_name: 'Acme', display_name: 'A' }) =>
		saveTenantSection('profile')(form(payload));
	beforeEach(() => {
		loadCapabilities.mockResolvedValue(caps([P.identityTenantsUpdate]));
	});

	it('invalid input is a 422 with field errors and no Go call', async () => {
		const r = await call({ legal_name: '', display_name: 'A' });
		expect(r).toMatchObject({
			status: 422,
			data: { fieldMessages: { legal_name: expect.any(String) } }
		});
		expect(goFetch).not.toHaveBeenCalled();
	});

	it("Go's 422 field errors (nested keys dotted) land on the form's fields", async () => {
		goFetch.mockResolvedValue(
			new Response(
				JSON.stringify({
					error: 'validation_failed',
					errors: { gst_number: ['GST number is not valid'], 'address.pincode': ['bad pincode'] }
				}),
				{ status: 422, headers: { 'content-type': 'application/json' } }
			)
		);
		const r = await call();
		expect(r).toMatchObject({
			status: 422,
			data: {
				fieldMessages: { gst_number: 'GST number is not valid', 'address.pincode': 'bad pincode' }
			}
		});
	});

	it('a Go refusal speaks an i18n key, never Go text', async () => {
		goFetch.mockResolvedValue(
			new Response(JSON.stringify({ error: 'forbidden', detail: 'RAW BACKEND TEXT' }), {
				status: 403,
				headers: { 'content-type': 'application/json' }
			})
		);
		const r = await call();
		expect(r).toMatchObject({
			status: 403,
			data: { formErrorKey: 'errors.code.forbidden' }
		});
		expect(JSON.stringify(r)).not.toContain('RAW BACKEND TEXT');
	});

	it('answers a Go redirect (never followed) with a 502 failure, not a crash', async () => {
		goFetch.mockResolvedValue(
			new Response(null, { status: 302, headers: { location: 'https://elsewhere/' } })
		);
		expect(await call()).toMatchObject({ status: 502 });
	});

	it('keeps the form on a Go outage', async () => {
		goFetch.mockImplementation(() => {
			throw new TypeError('fetch failed');
		});
		expect(await call()).toMatchObject({
			status: 502,
			data: { formErrorKey: 'auth.errors.upstreamUnavailable' }
		});
	});
});

// input-audit-identity C5 / input-audit-shared I3: `Number()` read `1e1` as 10 and `0x10` as 16, and
// anything unreadable as 0, so a value the screen calls invalid was saved as another number.
describe('a number field is digits only, or nothing is saved', () => {
	const POLICY = {
		min_length: '12',
		require_uppercase: 'on',
		max_failed_attempts: '5',
		lockout_minutes: '15'
	};
	beforeEach(() => {
		loadCapabilities.mockResolvedValue(caps([P.identityTenantsUpdateSettings]));
		goFetch.mockResolvedValue(new Response(null, { status: 204 }));
	});

	it.each(['1e1', '0x10', 'abc', '', ' 12', '12.0', '+12', '-12', '1,2', '१२'])(
		'min_length %j is a validation failure on that field and Go is not called',
		async (typed) => {
			const r = (await run(security, { ...POLICY, min_length: typed })) as {
				status: number;
				data: { fieldMessages: Record<string, string> };
			};
			expect(r.status).toBe(422);
			expect(Object.keys(r.data.fieldMessages)).toEqual(['password_policy.min_length']);
			expect(goFetch).not.toHaveBeenCalled();
		}
	);

	it.each([
		['max_failed_attempts', '1e1'],
		['max_failed_attempts', ''],
		['lockout_minutes', '0x10'],
		['lockout_minutes', 'abc']
	])(
		'the round-tripped %s %j is refused as well, never read as another number',
		async (field, typed) => {
			const r = (await run(security, { ...POLICY, [field]: typed })) as {
				status: number;
				data: { fieldMessages: Record<string, string> };
			};
			expect(r.status).toBe(422);
			expect(Object.keys(r.data.fieldMessages)).toEqual([`password_policy.${field}`]);
			expect(goFetch).not.toHaveBeenCalled();
		}
	);

	it('digits are sent as the number they spell', async () => {
		await run(security, POLICY);
		expect(goFetch).toHaveBeenCalledTimes(1);
		const sent = JSON.parse(String((goFetch.mock.calls[0][2] as { body: string }).body)) as {
			password_policy: Record<string, unknown>;
		};
		expect(sent.password_policy).toMatchObject({
			min_length: 12,
			max_failed_attempts: 5,
			lockout_minutes: 15
		});
	});
});

// RW4-I1 / RW1-M11: the five PATCHes are full-replace. A 409 must never adopt Go's version over the person's whole
// stale form: the action re-reads the company, keeps only the fields the person changed, and says what moved.
describe('a save that met another admin’s save (409 tenant_version_conflict)', () => {
	const LOADED = { legal_name: 'Acme Pharma', display_name: 'Acme' };
	const tenantDto = (over: Record<string, unknown> = {}) => ({
		id: '6f1d0a52-6a56-4c43-9b56-1b8a54f1c3aa',
		version: 4,
		slug: 'acme',
		legal_name: 'Acme Pharma Pvt Ltd',
		display_name: 'Acme',
		status: 'active',
		created_at: '2026-01-15T10:30:00Z',
		admin_address: {},
		password_policy: {
			min_length: 8,
			require_uppercase: true,
			require_lowercase: true,
			require_digit: true,
			require_symbol: true,
			max_failed_attempts: 5,
			lockout_minutes: 15
		},
		...over
	});
	const json = (body: unknown, status: number) =>
		new Response(JSON.stringify(body), {
			status,
			headers: { 'content-type': 'application/json' }
		});
	const conflict = () => json({ error: 'tenant_version_conflict', current_version: 4 }, 409);
	// admin A opened at v3 and changed only the display name
	const save = (extra: Record<string, string> = {}) =>
		run(profile, {
			legal_name: 'Acme Pharma',
			display_name: 'Acme Labs',
			expected_version: '3',
			loaded_values: JSON.stringify(LOADED),
			...extra
		});
	beforeEach(() => {
		loadCapabilities.mockResolvedValue(caps([P.identityTenantsUpdate]));
	});

	it('sends the version the form was loaded at', async () => {
		goFetch.mockResolvedValue(new Response(null, { status: 204 }));
		await save();
		const body = JSON.parse((goFetch.mock.calls[0]![2] as { body: string }).body);
		expect(body).toEqual({
			legal_name: 'Acme Pharma',
			display_name: 'Acme Labs',
			expected_version: 3
		});
	});

	it('re-reads the company, keeps only the edit, takes the other admin’s fields, and rebases on what it read', async () => {
		goFetch.mockResolvedValueOnce(conflict()).mockResolvedValueOnce(json(tenantDto(), 200));
		const r = (await save()) as { status: number; data: Record<string, unknown> };
		expect(goFetch).toHaveBeenCalledTimes(2);
		expect(goFetch.mock.calls[1]![1]).toBe('/v1/tenants/t-1');
		expect(r.status).toBe(409);
		expect(r.data).toMatchObject({
			formErrorKey: 'errors.code.tenant_version_conflict',
			// B's legal name is on the form, A's display name is kept
			values: { legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme Labs' },
			// the field B changed says so, where it is
			fieldKeys: { legal_name: 'pages.tenant.conflict.changedElsewhere' },
			// the next save is against the company as re-read, with that as its loaded values
			rebase: { version: 4, values: { legal_name: 'Acme Pharma Pvt Ltd', display_name: 'Acme' } }
		});
		expect(r.data).not.toHaveProperty('currentVersion');
	});

	it('marks a field both admins changed, keeping the person’s value', async () => {
		goFetch
			.mockResolvedValueOnce(conflict())
			.mockResolvedValueOnce(json(tenantDto({ display_name: 'Acme Health' }), 200));
		const r = (await save()) as { data: { values: unknown; fieldKeys: unknown } };
		expect(r.data.values).toMatchObject({ display_name: 'Acme Labs' });
		expect(r.data.fieldKeys).toMatchObject({
			display_name: 'pages.tenant.conflict.bothChanged'
		});
	});

	it('without the loaded values it cannot tell an edit: no rebase, so a second save is refused again', async () => {
		goFetch.mockResolvedValueOnce(conflict()).mockResolvedValueOnce(json(tenantDto(), 200));
		const r = (await save({ loaded_values: 'not json' })) as { data: Record<string, unknown> };
		expect(r.data).toMatchObject({ formErrorKey: 'pages.tenant.conflict.reload' });
		expect(r.data).not.toHaveProperty('rebase');
	});

	it('when the re-read fails it does not rebase either, and asks for a reload', async () => {
		goFetch.mockResolvedValueOnce(conflict()).mockResolvedValueOnce(json({ error: 'boom' }, 500));
		const r = (await save()) as { status: number; data: Record<string, unknown> };
		expect(r.status).toBe(409);
		expect(r.data).toMatchObject({ formErrorKey: 'pages.tenant.conflict.reload' });
		expect(r.data).not.toHaveProperty('rebase');
	});

	it('a form without its version is refused (422) before Go: never a silent last-write-wins', async () => {
		const r = await run(profile, { legal_name: 'Acme', display_name: 'A' }, false);
		expect(r).toMatchObject({
			status: 422,
			data: { formErrorKey: 'pages.tenant.conflict.reload' }
		});
		expect(goFetch).not.toHaveBeenCalled();
	});

	it('reads a failure body once: only a 409 is looked at for a version', async () => {
		const refused = json({ error: 'validation_failed', errors: { legal_name: ['bad'] } }, 422);
		refused.clone = () => {
			throw new Error('the body was read twice');
		};
		goFetch.mockResolvedValue(refused);
		expect(await save()).toMatchObject({
			status: 422,
			data: { fieldMessages: { legal_name: 'bad' } }
		});
	});
});

describe('what a form loads is the shape its action sends (the 409 rebase compares the two)', () => {
	it.each(Object.keys(TENANT_SECTION_PERMISSION) as Array<keyof typeof TENANT_SECTION_PERMISSION>)(
		'%s',
		async (section) => {
			const { TENANT_SECTIONS } = await import('#lib/features/tenant/server.ts');
			const { tenantSectionValues } = await import('#lib/features/tenant/view-models.ts');
			const tenant = {
				id: 'x',
				version: 1,
				slug: 'acme',
				legal_name: 'Acme',
				display_name: 'A',
				status: 'active',
				created_at: '2026-01-01T00:00:00Z',
				admin_address: { city: 'Pune' },
				password_policy: {
					min_length: 8,
					require_uppercase: true,
					require_lowercase: true,
					require_digit: true,
					require_symbol: true,
					max_failed_attempts: 5,
					lockout_minutes: 15
				}
			} as never;
			const loaded = tenantSectionValues(section, tenant);
			const full = TENANT_SECTIONS[section].full as (b: unknown) => unknown;
			expect(full(loaded)).toEqual(loaded);
		}
	);
});

describe('the section permission table covers exactly the gateway sections', () => {
	it('has the keys of TENANT_SECTIONS', async () => {
		const { TENANT_SECTIONS } = await import('#lib/features/tenant/server.ts');
		expect(Object.keys(TENANT_SECTION_PERMISSION).sort()).toEqual(
			Object.keys(TENANT_SECTIONS).sort()
		);
	});
});
