/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `capabilities` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const CapabilityRoleDto = /*#__PURE__*/ z
	.object({ id: z.string().uuid(), name: z.string(), is_super_admin: z.boolean() })
	.passthrough();
export const PasswordRulesDto = /*#__PURE__*/ z
	.object({
		min_length: z.number().int().gte(8).lte(128),
		max_length: z.number().int(),
		requires_uppercase: z.boolean(),
		requires_lowercase: z.boolean(),
		requires_digit: z.boolean(),
		requires_symbol: z.boolean()
	})
	.passthrough();
export const ImpersonationContextDto = /*#__PURE__*/ z
	.object({ session_id: z.string().uuid(), tenant_display_name: z.string() })
	.passthrough();
export const CapabilitiesDto = /*#__PURE__*/ z
	.object({
		person_id: z.string().uuid(),
		membership_id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		tenant_slug: z.string(),
		email: z.string().optional(),
		first_name: z.string().optional(),
		last_name: z.string().optional(),
		is_platform: z.boolean(),
		is_super_user: z.boolean(),
		must_change_password: z.boolean(),
		permissions: z.array(z.string()),
		effective_permissions: z.array(z.string()),
		roles: z.array(CapabilityRoleDto),
		rank: z.number().int().gte(0).lte(99),
		tier: z.enum(['owner', 'admin', 'manager', 'team_lead', 'user']),
		password_policy: PasswordRulesDto,
		impersonation: ImpersonationContextDto.optional()
	})
	.passthrough();

export { ErrorResponse };
