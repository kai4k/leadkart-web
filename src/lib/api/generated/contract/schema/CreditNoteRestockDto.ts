/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteRestockDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CreditNoteRestockDto = /*#__PURE__*/ z
	.object({
		requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		restocked_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		stalled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
