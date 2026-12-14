/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetSalesTargetsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SetSalesTargetPlan } from './SetSalesTargetPlan';

export const SetSalesTargetsRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().max(500).optional(),
		plans: /*#__PURE__*/ z.array(SetSalesTargetPlan).max(500)
	})
	.passthrough();
