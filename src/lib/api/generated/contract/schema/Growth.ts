/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Growth` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { Compared } from './Compared';
import { GrowthChanges } from './GrowthChanges';
import { GrowthFigures } from './GrowthFigures';
import { GrowthMonth } from './GrowthMonth';
import { PeriodRange } from './PeriodRange';
import { SalesBasis } from './SalesBasis';

export const Growth = /*#__PURE__*/ z
	.object({
		basis: SalesBasis,
		rows: /*#__PURE__*/ z.array(GrowthMonth),
		compare_months: /*#__PURE__*/ z.array(GrowthMonth).optional(),
		totals: GrowthFigures,
		compare_totals: /*#__PURE__*/ GrowthFigures.optional(),
		mom_bps: GrowthChanges,
		yoy_bps: GrowthChanges,
		period: /*#__PURE__*/ PeriodRange.optional(),
		compare_period: /*#__PURE__*/ PeriodRange.optional(),
		mom_compared: Compared,
		yoy_compared: Compared,
		financial_years: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string())
	})
	.passthrough();
