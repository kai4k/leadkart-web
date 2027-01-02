/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverseCreditNoteResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReverseCreditNoteResponse = /*#__PURE__*/ z
	.object({
		debit_note_id: /*#__PURE__*/ z.string().uuid().optional(),
		number_display: /*#__PURE__*/ z.string().optional(),
		waiting: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
