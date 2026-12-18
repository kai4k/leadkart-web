/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CapabilitiesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CapabilitiesMfa } from './CapabilitiesMfa';
import { CapabilityRoleDto } from './CapabilityRoleDto';
import { CompanyOptionDto } from './CompanyOptionDto';
import { ImpersonationContextDto } from './ImpersonationContextDto';
import { PasswordRulesDto } from './PasswordRulesDto';

export const CapabilitiesDto = /*#__PURE__*/ z
	.object({
		person_id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		tenant_slug: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string().optional(),
		first_name: /*#__PURE__*/ z.string().optional(),
		last_name: /*#__PURE__*/ z.string().optional(),
		is_platform: /*#__PURE__*/ z.boolean(),
		is_super_user: /*#__PURE__*/ z.boolean(),
		must_change_password: /*#__PURE__*/ z.boolean(),
		permissions: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		effective_permissions: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		roles: /*#__PURE__*/ z.array(CapabilityRoleDto),
		rank: /*#__PURE__*/ z.number().int().gte(0).lte(99),
		tier: /*#__PURE__*/ z.enum(['owner', 'admin', 'manager', 'team_lead', 'user']),
		password_policy: PasswordRulesDto,
		mfa: CapabilitiesMfa,
		companies: /*#__PURE__*/ z.array(CompanyOptionDto),
		impersonation: /*#__PURE__*/ ImpersonationContextDto.optional()
	})
	.passthrough();
