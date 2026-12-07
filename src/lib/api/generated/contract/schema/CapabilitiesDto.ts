/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CapabilitiesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CapabilityRoleDto } from './CapabilityRoleDto';
import { CompanyOptionDto } from './CompanyOptionDto';
import { ImpersonationContextDto } from './ImpersonationContextDto';
import { PasswordRulesDto } from './PasswordRulesDto';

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
		companies: z.array(CompanyOptionDto),
		impersonation: ImpersonationContextDto.optional()
	})
	.passthrough();
