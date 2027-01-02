/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeCorrectionDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ChequeCorrectionDto = /*#__PURE__*/ z
	.object({
		step: /*#__PURE__*/ z.enum(['deposit', 'clearance', 'settlement']),
		presentation: /*#__PURE__*/ z.number().int().gte(1),
		undone_date: /*#__PURE__*/ z.string(),
		reason: /*#__PURE__*/ z.string(),
		corrected_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		corrected_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
