/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateTenantSettingsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PasswordPolicyDto } from './PasswordPolicyDto';

export const UpdateTenantSettingsRequest = /*#__PURE__*/ z
	.object({
		password_policy: PasswordPolicyDto,
		expected_version: /*#__PURE__*/ z.number().int().gte(0).optional()
	})
	.passthrough();
