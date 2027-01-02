/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `AmendShipmentRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const AmendShipmentRequest = /*#__PURE__*/ z
	.object({
		carrier_name: /*#__PURE__*/ z.string().min(1),
		docket_number: /*#__PURE__*/ z.string(),
		reason: /*#__PURE__*/ z.string().min(1).max(1000)
	})
	.passthrough();
