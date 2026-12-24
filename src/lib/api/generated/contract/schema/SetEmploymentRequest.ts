/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetEmploymentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetEmploymentRequest = /*#__PURE__*/ z
	.object({
		joined_on: /*#__PURE__*/ z.string(),
		employment_type: /*#__PURE__*/ z.enum(['', 'full_time', 'part_time', 'contract', 'intern'])
	})
	.passthrough();
