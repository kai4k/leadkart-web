/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetSalesTargetPlan` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SetSalesTargetLine } from './SetSalesTargetLine';

export const SetSalesTargetPlan = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		value_paise: z.union([z.number(), z.null()]).optional(),
		lines: z.array(SetSalesTargetLine).max(200).optional(),
		expected_version: z.number().int().gte(0)
	})
	.passthrough();
