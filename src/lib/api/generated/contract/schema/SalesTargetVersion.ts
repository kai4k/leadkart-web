/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SalesTargetVersion` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SalesTargetProduct } from './SalesTargetProduct';

export const SalesTargetVersion = /*#__PURE__*/ z
	.object({
		version: z.number().int(),
		value_paise: z.union([z.number(), z.null()]),
		products: z.array(SalesTargetProduct),
		changed_by: z.string().uuid().optional(),
		changed_by_name: z.string().optional(),
		reason: z.string().optional(),
		changed_at: z.string().datetime({ offset: true })
	})
	.passthrough();
