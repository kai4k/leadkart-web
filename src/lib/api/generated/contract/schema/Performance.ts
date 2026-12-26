/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Performance` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const Performance = /*#__PURE__*/ z
	.object({
		sales_paise: /*#__PURE__*/ z.number().int(),
		sales_target_paise: /*#__PURE__*/ z.number().int().optional(),
		sales_achieved_bps: /*#__PURE__*/ z.number().int().optional(),
		activity_targets: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.number().int()
		),
		achieved: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int()),
		achieved_bps: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int()),
		trend: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int())
	})
	.passthrough();
