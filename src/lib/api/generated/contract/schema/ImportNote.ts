/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImportNote` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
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
			'expired_no_stock'
		]),
		original: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
