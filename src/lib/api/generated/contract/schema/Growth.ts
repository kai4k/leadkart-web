/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Growth` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { Compared } from './Compared';
import { GrowthMonth } from './GrowthMonth';
import { PeriodRange } from './PeriodRange';
import { SalesBasis } from './SalesBasis';

export const Growth = /*#__PURE__*/ z
	.object({
		basis: SalesBasis,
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
		),
		period: /*#__PURE__*/ PeriodRange.optional(),
		compare_period: /*#__PURE__*/ PeriodRange.optional(),
		mom_compared: Compared,
		yoy_compared: Compared,
		financial_years: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string())
	})
	.passthrough();
