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
		version: /*#__PURE__*/ z.number().int(),
		policy: CompanyCommercePolicy,
		changed_keys: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		reason: /*#__PURE__*/ z.string(),
		actor_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		changed_by_support: /*#__PURE__*/ z.boolean().optional(),
		changed_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
