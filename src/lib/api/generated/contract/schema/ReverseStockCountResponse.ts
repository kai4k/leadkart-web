/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverseStockCountResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReverseStockCountResponse = /*#__PURE__*/ z
	.object({ request_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()) })
	.passthrough();
