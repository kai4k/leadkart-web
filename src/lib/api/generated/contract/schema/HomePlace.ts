/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HomePlace` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HomePlace = /*#__PURE__*/ z
	.object({
		rank: /*#__PURE__*/ z.number().int(),
		person_id: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		value_paise: /*#__PURE__*/ z.number().int()
	})
	.partial()
	.passthrough();
