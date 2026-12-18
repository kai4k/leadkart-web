import type { Capabilities } from '#lib/features/auth/capabilities.ts';

/**
 * A catalogue viewer's capabilities: an owner of a fixture company who holds `effectivePermissions` (and is LeadKart
 * staff with `isPlatform`). What a guarded pattern needs to show itself on the catalogue: the tab bar's New, an app's
 * Import.
 */
export function catalogueCaps(
	effectivePermissions: readonly string[],
	{ isPlatform = false }: { isPlatform?: boolean } = {}
): Capabilities {
	return {
		person_id: 'fixture',
		membership_id: 'fixture',
		tenant_id: 'fixture',
		tenant_slug: 'fixture',
		is_platform: isPlatform,
		is_super_user: false,
		permissions: [],
		effective_permissions: [...effectivePermissions],
		roles: [],
		rank: 1,
		tier: 'owner',
		companies: [],
		mfa: { required: false, enrolled: false, step_up_at: null },
		must_change_password: false,
		password_policy: {
			min_length: 8,
			max_length: 1024,
			requires_uppercase: true,
			requires_lowercase: true,
			requires_digit: true,
			requires_symbol: true
		}
	};
}
