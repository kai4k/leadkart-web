/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillVersionRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseBillVersionRequest = /*#__PURE__*/ z
	.object({ version: /*#__PURE__*/ z.number().int() })
	.passthrough();
