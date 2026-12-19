/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogVerificationCallRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogVerificationCallRequest = /*#__PURE__*/ z
	.object({
		outcome: /*#__PURE__*/ z.enum(['verified', 'rejected', 'busy', 'no_answer', 'wrong_number']),
		notes: /*#__PURE__*/ z.string().optional(),
		callback_window_start_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		callback_window_end_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		consent_given: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
