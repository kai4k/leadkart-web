/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogVerificationCallRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogVerificationCallRequest = /*#__PURE__*/ z
	.object({
		outcome: z.enum(['verified', 'rejected', 'busy', 'no_answer', 'wrong_number']),
		notes: z.string().optional(),
		callback_window_start_at: z.string().datetime({ offset: true }).optional(),
		callback_window_end_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
