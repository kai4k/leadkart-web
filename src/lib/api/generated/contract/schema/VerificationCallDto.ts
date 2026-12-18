/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `VerificationCallDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CallbackWindowDto } from './CallbackWindowDto';

export const VerificationCallDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		outcome: /*#__PURE__*/ z.enum(['verified', 'rejected', 'busy', 'no_answer', 'wrong_number']),
		notes: /*#__PURE__*/ z.string(),
		callback_window: /*#__PURE__*/ CallbackWindowDto.nullable(),
		logged_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		logged_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		consent_given: /*#__PURE__*/ z.boolean().nullable()
	})
	.passthrough();
