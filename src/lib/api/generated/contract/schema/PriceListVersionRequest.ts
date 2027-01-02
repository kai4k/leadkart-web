/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PriceListVersionRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PriceListVersionRequest = /*#__PURE__*/ z
	.object({ expected_version: /*#__PURE__*/ z.number().int() })
	.passthrough();
