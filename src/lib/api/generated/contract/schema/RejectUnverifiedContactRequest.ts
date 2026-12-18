/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RejectUnverifiedContactRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RejectUnverifiedContactRequest = /*#__PURE__*/ z
	.object({
		reason_code: /*#__PURE__*/ z.enum([
			'wrong_number',
			'not_a_buyer',
			'no_consent',
			'duplicate',
			'unreachable',
			'other'
		]),
		reason: /*#__PURE__*/ z.string().min(1)
	})
	.passthrough();
