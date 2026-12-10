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
		membership_id: /*#__PURE__*/ z.string().uuid(),
		value_paise: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()])
			.optional(),
		lines: /*#__PURE__*/ z.array(SetSalesTargetLine).max(200).optional(),
		expected_version: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
