/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordChequeSeriesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ChequeSeriesItem } from './ChequeSeriesItem';

export const RecordChequeSeriesRequest = /*#__PURE__*/ z
	.object({
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		drawee_bank: /*#__PURE__*/ z.string().max(100),
		drawee_ifsc: /*#__PURE__*/ z
			.string()
			.regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/)
			.optional(),
		drawee_micr: /*#__PURE__*/ z
			.string()
			.regex(/^([0-9]{9})?$/)
			.optional(),
		drawer_name: /*#__PURE__*/ z.string().max(150),
		received_on: /*#__PURE__*/ z.string().optional(),
		notes: /*#__PURE__*/ z.string().max(500).optional(),
		cheques: /*#__PURE__*/ z.array(ChequeSeriesItem).min(1).max(24)
	})
	.passthrough();
