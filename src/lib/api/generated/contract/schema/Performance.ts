/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Performance` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ActivityTargetValues } from './ActivityTargetValues';

export const Performance = /*#__PURE__*/ z
	.object({
		sales_paise: /*#__PURE__*/ z.number().int(),
		sales_target_paise: /*#__PURE__*/ z.number().int().optional(),
		sales_achieved_bps: /*#__PURE__*/ z.number().int().optional(),
		activity_targets: ActivityTargetValues,
		achieved: ActivityTargetValues,
		achieved_bps: ActivityTargetValues,
		trend: /*#__PURE__*/ z.array(/*#__PURE__*/ z.number().int())
	})
	.passthrough();
