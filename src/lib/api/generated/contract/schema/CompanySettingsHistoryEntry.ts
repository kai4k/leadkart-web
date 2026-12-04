/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanySettingsHistoryEntry` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyCommercePolicy } from './CompanyCommercePolicy';

export const CompanySettingsHistoryEntry = /*#__PURE__*/ z
	.object({
		version: z.number().int(),
		policy: CompanyCommercePolicy,
		changed_keys: z.array(z.string()),
		reason: z.string(),
		actor_membership_id: z.string().uuid().optional(),
		changed_by_support: z.boolean().optional(),
		changed_at: z.string().datetime({ offset: true })
	})
	.passthrough();
