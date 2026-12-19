/**
 * The web's one authorisation rule — a pure module (no SvelteKit, no TanStack, no
 * icons) so server guards, the nav config and unit tests import it directly.
 *
 *   can(permission)  ⇔  the name is in `capabilities.effective_permissions`.
 *
 * Go computes that list per caller: it already holds everything `tenant.admin`
 * implies inside the caller's own tenant, everything a super user may do, and
 * leaves platform-reserved names out for non-operators. The web applies NO
 * implication of its own: no "tenant.admin grants identity.*", no
 * `is_super_user` shortcut, no `is_platform` shortcut, nothing derived from
 * tier or rank.
 *
 * `tier` and `rank` are presentation only (badges, wording, which Home a person gets: `features/home/view-models.ts`).
 *
 * One restriction, layered on top and only ever subtracting: while an operator
 * acts inside another tenant ("tenant context", the BFF sends X-Tenant-Id),
 * capabilities still describe the operator's own account, but Go refuses the
 * writes of several modules and the permission-request routes
 * (`tenant_scope_read_only` / `tenant_scope_not_supported`), and refuses those modules' reads to
 * a non-super operator. `inTenantContext` applies exactly that, in this one place (see
 * `isBlockedInTenantContext`, one of the two uses of `is_super_user`; `auth/permissions.ts` names both).
 */
import type { Capabilities } from './api';
import { isBlockedInTenantContext, P } from './permissions.ts';

export type { Capabilities };

type Caps = Capabilities | null | undefined;

/** Go's seniority band (ADR 0069). Presentation only. */
export type Tier = Capabilities['tier'];

export function can(caps: Caps, permission: string, inTenantContext = false): boolean {
	if (!caps) return false;
	// An impersonation session never buys: Go answers 403 `impersonation_not_allowed`, so the button is not offered.
	if (permission === P.marketplaceLeadsPurchase && caps.impersonation) return false;
	if (inTenantContext && isBlockedInTenantContext(permission, caps.is_super_user)) return false;
	return caps.effective_permissions.includes(permission);
}

export function canAny(
	caps: Caps,
	permissions: readonly string[],
	inTenantContext = false
): boolean {
	return permissions.some((permission) => can(caps, permission, inTenantContext));
}
