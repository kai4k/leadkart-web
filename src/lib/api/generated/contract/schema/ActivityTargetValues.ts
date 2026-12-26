/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ActivityTargetValues` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ActivityTargetValues = /*#__PURE__*/ z
	.object({
		calls: /*#__PURE__*/ z.number().int(),
		connected_calls: /*#__PURE__*/ z.number().int(),
		new_customers: /*#__PURE__*/ z.number().int(),
		collections_paise: /*#__PURE__*/ z.number().int(),
		quotations: /*#__PURE__*/ z.number().int(),
		orders: /*#__PURE__*/ z.number().int()
	})
	.partial()
	.passthrough();
