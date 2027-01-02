/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportNote` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ImportNote = /*#__PURE__*/ z
	.object({
		field: /*#__PURE__*/ z.string(),
		code: /*#__PURE__*/ z.enum([
			'invalid',
			'too_long',
			'invalid_characters',
			'gst_rate_not_active',
			'not_in_list',
			'inactive',
			'schedule_off',
			'in_future',
			'negative_stock_zeroed',
			'expired_no_stock',
			'phone_shared_blanked',
			'not_whole',
			'not_applicable',
			'no_member',
			'owner_conflict',
			'mapped_to_other',
			'next_step_waiting_for_owner',
			'defaulted',
			'lead_terminal'
		]),
		original: /*#__PURE__*/ z.string().optional(),
		ref: /*#__PURE__*/ z
			.object({ kind: /*#__PURE__*/ z.string(), source_key: /*#__PURE__*/ z.string() })
			.passthrough()
			.optional(),
		record_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
