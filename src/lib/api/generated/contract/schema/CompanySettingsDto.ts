/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanySettingsDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyCommercePolicy } from './CompanyCommercePolicy';
import { CompanySettingOption } from './CompanySettingOption';

export const CompanySettingsDto = /*#__PURE__*/ z
	.object({
		tenant_id: z.string().uuid(),
		version: z.number().int(),
		policy: CompanyCommercePolicy,
		options: z.array(CompanySettingOption),
		updated_at: z.string().datetime({ offset: true }).optional(),
		updated_by_membership_id: z.string().uuid().optional()
	})
	.passthrough();
