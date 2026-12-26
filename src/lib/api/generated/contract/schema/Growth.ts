/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Growth` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { GrowthMonth } from './GrowthMonth';

export const Growth = /*#__PURE__*/ z
	.object({
		basis: /*#__PURE__*/ z.string(),
		rows: /*#__PURE__*/ z.array(GrowthMonth),
		compare_months: /*#__PURE__*/ z.array(GrowthMonth).optional(),
		totals: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int()),
		compare_totals: /*#__PURE__*/ z
			.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int())
			.optional(),
		mom_bps: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
		),
		yoy_bps: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
		)
	})
	.passthrough();
