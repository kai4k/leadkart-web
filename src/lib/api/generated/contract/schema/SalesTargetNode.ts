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
		membership_id: /*#__PURE__*/ z.string().uuid(),
		person_id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		active: /*#__PURE__*/ z.boolean(),
		reports_to: /*#__PURE__*/ z.string().uuid().optional(),
		depth: /*#__PURE__*/ z.number().int(),
		target_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		achieved_paise: /*#__PURE__*/ z.number().int(),
		team_target_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		team_achieved_paise: /*#__PURE__*/ z.number().int(),
		version: /*#__PURE__*/ z.number().int(),
		products: /*#__PURE__*/ z.array(SalesTargetProduct),
		can_set: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
