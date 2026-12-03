/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SalesTargetNode` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SalesTargetProduct } from './SalesTargetProduct';

export const SalesTargetNode = /*#__PURE__*/ z
	.object({
		membership_id: z.string().uuid(),
		person_id: z.string().uuid(),
		name: z.string(),
		active: z.boolean(),
		reports_to: z.string().uuid().optional(),
		depth: z.number().int(),
		target_paise: z.union([z.number(), z.null()]),
		achieved_paise: z.number().int(),
		team_target_paise: z.union([z.number(), z.null()]),
		team_achieved_paise: z.number().int(),
		version: z.number().int(),
		products: z.array(SalesTargetProduct),
		can_set: z.boolean()
	})
	.passthrough();
