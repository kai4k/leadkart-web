/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintPayment` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintPayment = /*#__PURE__*/ z
	.object({
		bank_lines: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		upi_id: /*#__PURE__*/ z.string(),
		upi_qr: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
