/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ContactUploadStateCountsDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ContactUploadStateCountsDto = /*#__PURE__*/ z
	.object({
		new: /*#__PURE__*/ z.number().int(),
		in_call: /*#__PURE__*/ z.number().int(),
		busy: /*#__PURE__*/ z.number().int(),
		verified: /*#__PURE__*/ z.number().int(),
		rejected: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
