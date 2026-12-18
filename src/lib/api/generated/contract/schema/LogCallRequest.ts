/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogCallRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogCallRequest = /*#__PURE__*/ z
	.object({
		outcome: /*#__PURE__*/ z.enum([
			'connected',
			'no_answer',
			'busy',
			'wrong_number',
			'not_interested',
			'interested',
			'callback_requested',
			'converted',
			'other'
		]),
		notes: /*#__PURE__*/ z.string().optional(),
		callback_window_start_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		callback_window_end_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
