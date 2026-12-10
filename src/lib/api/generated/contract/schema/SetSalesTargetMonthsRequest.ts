/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetSalesTargetMonthsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SetSalesTargetMonthPlan } from './SetSalesTargetMonthPlan';

export const SetSalesTargetMonthsRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().max(500).optional(),
		plans: /*#__PURE__*/ z.array(SetSalesTargetMonthPlan).max(500)
	})
	.passthrough();
