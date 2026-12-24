/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EwayBillDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EwayBillDto = /*#__PURE__*/ z
	.object({
		number: /*#__PURE__*/ z.string(),
		date: /*#__PURE__*/ z.string(),
		valid_until: /*#__PURE__*/ z.string(),
		vehicle_number: /*#__PURE__*/ z.string().optional(),
		transporter_id: /*#__PURE__*/ z.string().optional(),
		transporter_name: /*#__PURE__*/ z.string().optional(),
		recorded_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
