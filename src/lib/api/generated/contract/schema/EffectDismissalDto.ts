/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EffectDismissalDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EffectDismissalDto = /*#__PURE__*/ z
	.object({
		dismissed_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		reason: /*#__PURE__*/ z.string().min(10).max(500),
		dismissed_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		dismissed_by_support: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
