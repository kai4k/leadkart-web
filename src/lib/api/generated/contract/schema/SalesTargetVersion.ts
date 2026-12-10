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
		version: /*#__PURE__*/ z.number().int(),
		value_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		products: /*#__PURE__*/ z.array(SalesTargetProduct),
		changed_by: /*#__PURE__*/ z.string().uuid().optional(),
		changed_by_name: /*#__PURE__*/ z.string().optional(),
		reason: /*#__PURE__*/ z.string().optional(),
		changed_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
