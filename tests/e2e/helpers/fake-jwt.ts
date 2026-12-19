/**
 * Test helper — mints JWT fixtures and DTO fakes for e2e and unit tests.
 *
 * BFF model (2026-05-20): the browser no longer decodes JWTs. However,
 * these helpers are still needed because:
 *   1. The BFF proxy makes server-to-server calls to Go using Bearer JWTs.
 *      A mock Go server (for e2e) needs to return structurally valid tokens.
 *   2. Unit tests for lib/api/jwt.ts (the decoder used server-side) still
 *      need fakeAccessToken() to produce valid inputs.
 *   3. fakeCapabilitiesResponse(), fakeUserDto(), etc. are the canonical
 *      DTO fakes used everywhere — independent of the auth transport.
 *
 * Note: fakeRefreshToken() is kept because the mock Go server needs to
 * return a refresh token that the BFF can forward back to Go on refresh.
 * The browser no longer decodes the refresh token (it's httpOnly).
 *
 * DTO fakes for the canonical Phase D/E/F endpoints:
 *   GET /v1/auth/me/capabilities  → fakeCapabilitiesResponse()
 *   GET /v1/users/:id             → fakeUserDto()
 *   GET /v1/auth/sessions         → fakeSessionDto()
 *   GET /v1/tenants/:id           → fakeTenantDto()
 *
 * Every builder returns a body that parses with Go's GENERATED schema
 * (src/lib/api/generated; asserted in tests/unit/contract/fixture-contract.test.ts),
 * so the web's own schemas are exercised on bodies Go could really send. The DTO
 * builders run through the generator (`tests/support/fake`): what they pin is what
 * the specs read; any field Go requires beyond it is filled from the contract.
 */
import type { z } from 'zod';
import {
	CapabilitiesDto as GoCapabilitiesDto,
	LoginResponse as GoLoginResponse,
	SessionDto as GoSessionDto,
	type TenantDto as GoTenantDto,
	type UserDto as GoUserDto
} from '../../../src/lib/api/generated/openapi-zod.ts';
import { fake, fakeMember, fakeTenant, type Overrides } from '../../support/fake/index.ts';

export const TEST_TENANT_ID = '00000000-0000-4000-8000-000000000001';
export const TEST_PERSON_ID = '00000000-0000-4000-8000-000000000a01';
export const TEST_MEMBERSHIP_ID = '00000000-0000-4000-8000-000000000b01';
export const TEST_TENANT_SLUG = 'acme';
/** Fake refresh-token family ID — used to populate fake session DTOs. */
export const TEST_FAMILY_ID = '00000000-0000-4000-8000-000000000f01';

// ── Tier / Permission types ────────────────────────────────────────

export type Tier = 'platform-super' | 'platform-staff' | 'tenant-admin' | 'tenant-user' | 'unknown';
export type Permission = string;

/**
 * Mints a fake-but-decodable JWT. Caller can override individual
 * claims (e.g. is_platform: true) for permission-gated tests.
 */
export function fakeAccessToken(overrides: Record<string, unknown> = {}): string {
	const nowSec = Math.floor(Date.now() / 1000);
	const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT', kid: 'test-key' }));
	const payload = base64url(
		JSON.stringify({
			sub: TEST_PERSON_ID,
			tenant_id: TEST_TENANT_ID,
			tenant_slug: TEST_TENANT_SLUG,
			membership_id: TEST_MEMBERSHIP_ID,
			security_stamp: 'test-stamp',
			is_platform: false,
			is_super_user: false,
			permission: [],
			iat: nowSec,
			nbf: nowSec,
			exp: nowSec + 3600,
			iss: 'leadkart-identity-test',
			aud: ['leadkart-api'],
			jti: 'test-jti',
			...overrides
		})
	);
	return `${header}.${payload}.fake-signature-not-verified`;
}

/**
 * An impersonation session's scoped token (ADR 0045, leadkart-go `create_impersonation_session`): the operator's `sub`,
 * the company's tenant, the session's synthetic membership (a UUID Go derives from the session), `tenant.admin` only, the impersonation audience and the RFC 8693 `act`
 * claim naming the operator and the session (what the BFF binds it by, and what the mock's Go gates read).
 */
export function fakeImpersonationToken(
	sessionId: string,
	tenantId: string,
	membershipId: string,
	operatorId: string = TEST_PERSON_ID
): string {
	return fakeAccessToken({
		sub: operatorId,
		tenant_id: tenantId,
		membership_id: membershipId,
		is_platform: false,
		is_super_user: false,
		permission: ['tenant.admin'],
		aud: ['leadkart-impersonation'],
		act: { sub: operatorId, session_id: sessionId, reason: 'Investigating support ticket #LK-1234' }
	});
}

/**
 * Mints a fake-but-decodable refresh token JWT. The `fam` claim is
 * used by SessionStore.activeFamilyId to identify the current device
 * row in SessionsList without an extra API round-trip.
 */
export function fakeRefreshToken(familyId: string = TEST_FAMILY_ID): string {
	const nowSec = Math.floor(Date.now() / 1000);
	const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT', kid: 'test-key' }));
	const payload = base64url(
		JSON.stringify({
			sub: TEST_PERSON_ID,
			tenant_id: TEST_TENANT_ID,
			fam: familyId,
			iat: nowSec,
			exp: nowSec + 86400,
			iss: 'leadkart-identity-test',
			aud: ['leadkart-api'],
			jti: 'test-refresh-jti'
		})
	);
	return `${header}.${payload}.fake-signature-not-verified`;
}

/**
 * Wire shape of leadkart-go's `POST /v1/auth/login` 200 response
 * (per `internal/identity/ports/dto.go` LoginResponse). The principal
 * lives in the JWT, not the body.
 *
 * Optional `claimOverrides` lets a test mint a tier-specific JWT
 * (e.g. `{ is_platform: true }` for Platform-tier tests, or
 * `{ permission: ['tenant.admin'] }` for tenant-admin tier).
 */
/** A device token in Go's one spelling (device_token.go): the BFF sends a cookie value on only when it has this shape. */
export const E2E_DEVICE_TOKEN = `v1.${'e2eDeviceId'.padEnd(22, 'A')}.1766000000.${'e2eDeviceMac'.padEnd(43, 'B')}`;

export function fakeLoginResponse(
	claimOverrides: Record<string, unknown> = {}
): z.infer<typeof GoLoginResponse> {
	// the schema faker fills what Go requires; only what the specs read is pinned (the tokens, the Bearer type, the
	// known-browser token of a full sign-in: BFF_API_CHANGES 5ap)
	return fake(
		GoLoginResponse,
		{
			access_token: fakeAccessToken(claimOverrides),
			refresh_token: fakeRefreshToken(),
			access_token_expires_at: new Date(Date.now() + 3_600_000).toISOString(),
			token_type: 'Bearer',
			must_change_password: false,
			device_token: E2E_DEVICE_TOKEN
		},
		// callable at import time (a spec's module-level body): a fixed seed, not the running test's
		{ seed: 'fakeLoginResponse' }
	);
}

function base64url(s: string): string {
	return Buffer.from(s, 'utf-8')
		.toString('base64')
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

// ── Canonical DTO fakes — derived from schemas.ts ─────────────────

/**
 * Canonical GET /v1/auth/me/capabilities response matching
 * capabilitiesSchema. Must be returned by every (app) route that
 * signs in — the Sidebar + UserMenu query this on mount.
 *
 * `effective_permissions` is what the web authorises on (Go expands
 * tenant.admin / super-user authority into it server-side); `rank` and
 * `tier` are Go's seniority, presentation only.
 */
/** Go's default password rules (`GET /auth/me/capabilities` `password_policy`). */
export const DEFAULT_PASSWORD_RULES = {
	min_length: 8,
	max_length: 1024,
	requires_uppercase: true,
	requires_lowercase: true,
	requires_digit: true,
	requires_symbol: true
};

export function fakeCapabilitiesResponse(overrides?: {
	permissions?: Permission[];
	is_platform?: boolean;
	is_super_user?: boolean;
	tenant_id?: string;
	tenant_slug?: string;
	membership_id?: string;
	person_id?: string;
	email?: string;
	first_name?: string;
	last_name?: string;
	roles?: Array<{ id: string; name: string; is_super_admin: boolean }>;
	/** What Go computed for the caller; defaults to `permissions` (no expansion). */
	effective_permissions?: Permission[];
	/** Seniority (0 = owner, 99 = no role) and its band; presentation only. */
	rank?: number;
	tier?: 'owner' | 'admin' | 'manager' | 'team_lead' | 'user';
	must_change_password?: boolean;
	/** Only an impersonation session's own token carries it. */
	impersonation?: { session_id: string; tenant_display_name: string };
}) {
	const membershipId = overrides?.membership_id ?? TEST_MEMBERSHIP_ID;
	return {
		...onContract(GoCapabilitiesDto, `capabilities:${membershipId}`),
		...capabilityPins(overrides, membershipId)
	};
}

function capabilityPins(
	overrides: Parameters<typeof fakeCapabilitiesResponse>[0],
	membershipId: string
) {
	return {
		person_id: overrides?.person_id ?? TEST_PERSON_ID,
		membership_id: membershipId,
		tenant_id: overrides?.tenant_id ?? TEST_TENANT_ID,
		tenant_slug: overrides?.tenant_slug ?? TEST_TENANT_SLUG,
		email: overrides?.email ?? 'test@example.com',
		first_name: overrides?.first_name ?? 'Test',
		last_name: overrides?.last_name ?? 'User',
		is_platform: overrides?.is_platform ?? false,
		is_super_user: overrides?.is_super_user ?? false,
		permissions: overrides?.permissions ?? [],
		effective_permissions: overrides?.effective_permissions ?? overrides?.permissions ?? [],
		roles: overrides?.roles ?? [],
		rank: overrides?.rank ?? 99,
		tier: overrides?.tier ?? 'user',
		must_change_password: overrides?.must_change_password ?? false,
		// no second factor in force: a spec about it sets its own
		mfa: { required: false, enrolled: false, step_up_at: null },
		// the caller's own tenant's rules (the 8-character default of the owner's ruling, 2026-11-21)
		password_policy: DEFAULT_PASSWORD_RULES,
		...(overrides?.impersonation ? { impersonation: overrides.impersonation } : {})
	};
}

/**
 * The generated record under what a builder pins: every field Go requires, from the contract (a field Go adds is
 * filled here, never missing), then the builder's own values and the caller's overrides on top, exactly as before.
 * Seeded by the record's kind and id, so a builder answers the same body in every runner and every test.
 */
function onContract<S extends z.ZodType>(
	schema: S,
	seed: string,
	overrides?: Overrides<S>
): z.output<S> {
	return fake(schema, overrides, { seed });
}

/**
 * Canonical UserDto (GET /v1/users/:membership_id), Go's generated type.
 * Go omits empty optional fields (omitzero), so left_at / reports_to are absent by default.
 */
export type UserDto = z.output<typeof GoUserDto>;

/**
 * What Go does for an `omitzero` string: an empty value is ABSENT from the JSON, never `''`.
 * Applied to every builder's output (overrides included), so a fixture cannot send what Go never sends.
 */
function omitEmptyStrings<T extends object>(dto: T, keys: ReadonlyArray<keyof T>): T {
	const out = { ...dto };
	for (const key of keys) if ((out[key] as unknown) === '') delete out[key];
	return out;
}

const USER_OMITZERO = [
	'designation',
	'department',
	'status_message',
	'left_at',
	'reports_to'
] as const;

export function fakeUserDto(overrides?: Partial<UserDto>): UserDto {
	// a member of the signed-in company, and in good standing unless a spec says otherwise; everything else Go
	// requires is generated, and the record is the same whenever its membership id is
	return omitEmptyStrings(
		fakeMember(
			{ tenant_id: TEST_TENANT_ID, status: 'active', ...overrides },
			{ include: [], seed: `member:${overrides?.membership_id ?? TEST_MEMBERSHIP_ID}` }
		),
		USER_OMITZERO
	);
}

/** Canonical SessionDto (GET /v1/auth/sessions), Go's generated type. */
export type SessionDto = z.output<typeof GoSessionDto>;

export function fakeSessionDto(overrides?: Partial<SessionDto>): SessionDto {
	return onContract(GoSessionDto, `session:${overrides?.family_id ?? TEST_FAMILY_ID}`, overrides);
}

/** Canonical TenantDto (GET /v1/tenants/:id), Go's generated type. */
export type TenantDto = z.output<typeof GoTenantDto>;

const TENANT_OMITZERO = [
	'gst_number',
	'pan_number',
	'drug_licence_number',
	'admin_phone',
	'locale',
	'time_zone',
	'date_format',
	'currency'
] as const;

/**
 * The policy Go reports for a company that never saved one: `DefaultPasswordPolicy()` at
 * leadkart-go 6ebcddf (internal/identity/domain/tenant/settings.go) projected on every read
 * (query/tenant.go). 8 characters, all four classes, 5 attempts, 15 minutes.
 */
export const DEFAULT_PASSWORD_POLICY: TenantDto['password_policy'] = {
	min_length: 8,
	require_uppercase: true,
	require_lowercase: true,
	require_digit: true,
	require_symbol: true,
	max_failed_attempts: 5,
	lockout_minutes: 15
};

export function fakeTenantDto(overrides?: Partial<TenantDto>): TenantDto {
	// the signed-in company (its id and slug) unless the spec names another, and active unless it says otherwise;
	// everything else Go requires is generated, and the record is the same whenever its id is
	const id = overrides?.id ?? TEST_TENANT_ID;
	return omitEmptyStrings(
		fakeTenant(
			{
				...(id === TEST_TENANT_ID ? { id, slug: TEST_TENANT_SLUG } : {}),
				status: 'active',
				...overrides
			},
			{ include: [], seed: `tenant:${id}` }
		),
		TENANT_OMITZERO
	);
}
