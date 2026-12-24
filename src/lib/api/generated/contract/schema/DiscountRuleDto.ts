/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DiscountRuleDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DiscountRuleDto = /*#__PURE__*/ z
	.object({
		per_share_bps: /*#__PURE__*/ z.number().int(),
		cap_bps: /*#__PURE__*/ z.number().int(),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_by: /*#__PURE__*/ z.string().uuid().nullable()
	})
	.passthrough();
