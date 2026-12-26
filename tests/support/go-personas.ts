/**
 * The ONE persona builder for unit and e2e tests: it projects a caller the way leadkart-go does,
 * so a test never hand-writes `effective_permissions`.
 *
 * The permission names, the implication tables and the seeded roles come from Go's `api/role-catalog.json`,
 * pinned beside the spec (`npm run openapi:check`). Only the rule that combines them is written here
 * (`internal/common/authn/authorize.go` `satisfiesIn`, for the caller's OWN tenant):
 *   1. a super user satisfies everything;
 *   2. a held name satisfies itself, except a platform-reserved one (other than `tenant.admin`), which only
 *      counts for a platform operator;
 *   3. `tenant.admin` implies the names Go lists as implied;
 *   4. an admin-tier-only name counts through 2 and 3 only at the Administrator tier or above;
 *   5. a platform operator's `platform.*` grant satisfies the `identity.*` names it is the equivalent of.
 * `tests/unit/support/go-personas.test.ts` holds it to the effective list Go publishes for every seeded role.
 *
 * `internal/identity/ports/me_http.go`: `permissions` is what the JWT holds, `effective_permissions` is the
 * list above; `rank` / `tier` come from the caller's best (lowest) role level.
 */
import type { Capabilities } from '../../src/lib/features/auth/capabilities.ts';
import { P } from '../../src/lib/features/auth/permissions.ts';
import { CapabilitiesDto, CompanyOptionDto } from '../../src/lib/api/generated/openapi-zod.ts';
import catalog from '../../src/lib/api/generated/role-catalog.json' with { type: 'json' };
import { fake } from './fake/index.ts';

const TENANT_ADMIN = 'tenant.admin';

/** Go `platformReserved`: `tenant.admin` never implies these (and `tenant.admin` itself is only satisfied by holding it). */
export const PLATFORM_RESERVED: ReadonlySet<string> = new Set(catalog.platform_reserved);

const PLATFORM_EQUIVALENTS: Readonly<Record<string, readonly string[]>> =
	catalog.platform_equivalents;
const PLATFORM_MANAGED_ROLE: ReadonlySet<string> = new Set(catalog.platform_managed_role);
const IMPLIED_BY_TENANT_ADMIN: ReadonlySet<string> = new Set(catalog.implied_by_tenant_admin);
const ADMIN_TIER_ONLY: ReadonlySet<string> = new Set(catalog.admin_tier_only);

/** Every name in Go's catalogue: a super user's effective permissions. */
export const ALL_PERMISSIONS: readonly string[] = catalog.permissions;

export interface Claims {
	/** What the JWT holds (the union of the caller's role grants and overrides). */
	permissions: readonly string[];
	isSuperUser?: boolean;
	/** Slug-anchored to the platform tenant. */
	isPlatform?: boolean;
	/** An impersonation session (Go `Claims.Act != nil`): a platform operator acting inside a company. It is not a platform operator itself, and it satisfies the role-management names through the company's own grants. */
	isImpersonation?: boolean;
	/** The caller's best (lowest) role level; a caller with no role is 99. */
	rank?: number;
}

/** Go `satisfiesIn` for the caller's own tenant, with `superUserHolds` and `tenantPlaneMayHold`. */
function satisfies(c: Claims, required: string): boolean {
	if (!ALL_PERMISSIONS.includes(required)) return false;
	const platformManaged = PLATFORM_MANAGED_ROLE.has(required);
	const impersonating = c.isImpersonation === true;
	// IsPlatformOperator: slug-anchored AND not an impersonation token.
	const operator = c.isPlatform === true && !impersonating;
	// superUserHolds
	if (c.isSuperUser && (!platformManaged || c.isPlatform === true)) return true;
	// tenantPlaneMayHold: the role-management names are held through the tenant plane only by an impersonation
	// session or a platform operator; an admin-tier-only name only at the Administrator tier or in a session.
	const tenantPlane = platformManaged
		? impersonating || operator
		: impersonating || !ADMIN_TIER_ONLY.has(required) || (c.rank ?? 99) <= catalog.admin_tier_rank;
	if (c.permissions.includes(required)) {
		if (PLATFORM_RESERVED.has(required) && required !== TENANT_ADMIN) return operator;
		if (tenantPlane) return true;
	}
	if (tenantPlane && c.permissions.includes(TENANT_ADMIN) && IMPLIED_BY_TENANT_ADMIN.has(required))
		return true;
	if (operator)
		return (PLATFORM_EQUIVALENTS[required] ?? []).some((eq) => c.permissions.includes(eq));
	return false;
}

/** The claims Go mints for an impersonation session, whoever the operator is: the token is downgraded. */
export const IMPERSONATION_CLAIMS = { permissions: [TENANT_ADMIN], isImpersonation: true } as const;

/** Go `EffectivePermissions`: every catalogue name the caller satisfies, sorted. */
export function effectivePermissions(c: Claims): string[] {
	return ALL_PERMISSIONS.filter((name) => satisfies(c, name)).sort();
}

/** Go `Rank.Tier`: 0 owner, 1-10 admin, 11-20 manager, 21-30 team lead, 31-99 user. */
export function tierOfRank(rank: number): NonNullable<Capabilities['tier']> {
	if (rank < 0) return 'user';
	if (rank === 0) return 'owner';
	if (rank <= 10) return 'admin';
	if (rank <= 20) return 'manager';
	if (rank <= 30) return 'team_lead';
	return 'user';
}

// ── The seeded roles (role-catalog.json `roles`) ───────────────────────────────────────────────────

export interface SeededRole {
	level: number;
	grants: readonly string[];
}

export const SEEDED: Readonly<Record<string, SeededRole>> = Object.fromEntries(
	catalog.roles.map((r) => [r.name, { level: r.hierarchy_level, grants: r.permissions }])
);

// ── Capabilities (the GET /v1/auth/me/capabilities body) ───────────────────────────────────────────

/**
 * A Capabilities body with the given effective list as is: for tests that need a specific set. What Go requires
 * beyond the pinned grants (the ids, the password rules) is generated from the contract, the same record every call.
 */
export function caps(
	effective: readonly string[],
	overrides: Partial<Capabilities> = {}
): Capabilities {
	return fake(
		CapabilitiesDto,
		{
			tenant_slug: 'acme',
			is_platform: false,
			is_super_user: false,
			permissions: [],
			effective_permissions: [...effective],
			roles: [],
			rank: 99,
			tier: 'user',
			must_change_password: false,
			// one company unless a test is about several (Switch company shows from two)
			companies: [],
			mfa: { required: false, enrolled: false, step_up_at: null },
			...overrides
		},
		{ seed: 'persona-capabilities' }
	);
}

/** `n` companies of one person (distinct, from the contract): `caps([], { companies: companies(2) })`. */
export const companies = (n: number): Capabilities['companies'] =>
	Array.from({ length: n }, (_, i) => fake(CompanyOptionDto, {}, { seed: `person-company:${i}` }));

/** What the JWT holds for a caller with these roles, extra grants and flags. */
export interface PersonaInput {
	roles?: readonly string[];
	/** Extra JWT permissions (an override grant, or an operator's `platform.*` names). */
	grants?: readonly string[];
	isPlatform?: boolean;
	isSuperUser?: boolean;
	/** Overrides the rank taken from the best role. */
	rank?: number;
}

/**
 * The caller Go would describe: JWT permissions = role grants + extra grants, effective list by
 * Go's rules, rank = the best (lowest) role level, tier from the rank.
 */
export function persona(input: PersonaInput = {}): Capabilities {
	const roles = input.roles ?? [];
	const permissions = [
		...new Set([...roles.flatMap((r) => SEEDED[r]!.grants), ...(input.grants ?? [])])
	];
	const rank =
		input.rank ?? (roles.length > 0 ? Math.min(...roles.map((r) => SEEDED[r]!.level)) : 99);
	return caps(
		effectivePermissions({
			permissions,
			isPlatform: input.isPlatform,
			isSuperUser: input.isSuperUser,
			rank
		}),
		{
			permissions,
			is_platform: input.isPlatform ?? false,
			is_super_user: input.isSuperUser ?? false,
			tenant_slug: input.isPlatform ? 'platform' : 'acme',
			roles: roles.map((name, i) => ({
				id: `00000000-0000-4000-8000-00000000010${i}`,
				name,
				is_super_admin: false
			})),
			rank,
			tier: tierOfRank(rank)
		}
	);
}

// ── Named personas ─────────────────────────────────────────────────────────────────────────────────

export const OWNER = persona({ roles: ['Company Owner'] });
/** A tenant created today: Administrator holds `tenant.admin` (new tenants; ADR 0069 Q2). */
export const NEW_TENANT_ADMIN = persona({ roles: ['Administrator'] });
/**
 * A hand-picked set of read grants WITHOUT `tenant.admin`, for tests that need "can see these pages and
 * nothing else". It is an input to `persona({ grants })`, not a role Go seeds: no rank is claimed.
 */
export const READ_ONLY_GRANTS: readonly string[] = [
	P.identityTenantsView,
	P.identityUsersView,
	P.identityRolesView,
	P.crmLeadsRead,
	P.ordersOrdersRead // the orders list; quotations alone open nothing
];
export const SENIOR_MANAGER = persona({ roles: ['Senior Manager'] });
export const SALES_MANAGER = persona({ roles: ['Sales Manager'] });
export const PURCHASE_MANAGER = persona({ roles: ['Purchase Manager'] });
export const ACCOUNTS_MANAGER = persona({ roles: ['Accounts Manager'] });
export const ACCOUNTS_EXECUTIVE = persona({ roles: ['Accounts Executive'] });
export const TEAM_LEAD = persona({ roles: ['Team Lead'] });
export const SALES_EXECUTIVE = persona({ roles: ['Sales Executive'] });
export const OFFICE_EXECUTIVE = persona({ roles: ['Office Executive'] });
/** A platform operator holding ONE `platform.*` name (Go adds the identity equivalents). */
export const OPERATOR_ONE_PERMISSION = persona({
	isPlatform: true,
	grants: [P.platformTenantsView]
});
/** A platform operator with the full `platform.*` set but not the super flag. */
export const OPERATOR_PLATFORM_ADMIN = persona({
	isPlatform: true,
	grants: [...PLATFORM_RESERVED].filter((n) => n.startsWith('platform.'))
});
/** `is_super_user`: Go answers every catalogue name. */
export const SUPER_USER = persona({ isPlatform: true, isSuperUser: true });
export const NO_PERMISSIONS = persona();
