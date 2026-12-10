/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBucket` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBucket = /*#__PURE__*/ z
	.object({ count: /*#__PURE__*/ z.number().int(), amount_paise: /*#__PURE__*/ z.number().int() })
	.passthrough();
