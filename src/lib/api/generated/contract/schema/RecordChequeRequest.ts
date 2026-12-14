/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecordChequeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ChequeAllocationDto } from './ChequeAllocationDto';

export const RecordChequeRequest = /*#__PURE__*/ z
	.object({
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string().regex(/^[0-9]{6}$/),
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
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		cheque_date: /*#__PURE__*/ z.string(),
		received_on: /*#__PURE__*/ z.string().optional(),
		notes: /*#__PURE__*/ z.string().max(500).optional(),
		allocations: /*#__PURE__*/ z.array(ChequeAllocationDto).optional()
	})
	.passthrough();
