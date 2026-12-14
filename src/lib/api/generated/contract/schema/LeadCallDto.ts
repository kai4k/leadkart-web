/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadCallDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadCallDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid(),
		outcome: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string().optional(),
		logged_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		logged_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		callback_window_start_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		callback_window_end_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
