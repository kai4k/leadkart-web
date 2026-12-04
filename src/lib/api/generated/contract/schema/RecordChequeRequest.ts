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
		customer_lead_id: z.string().uuid(),
		number: z.string().regex(/^[0-9]{6}$/),
		drawee_bank: z.string().max(100),
		drawee_ifsc: z
			.string()
			.regex(/^([A-Z]{4}0[A-Z0-9]{6})?$/)
			.optional(),
		drawee_micr: z
			.string()
			.regex(/^([0-9]{9})?$/)
			.optional(),
		drawer_name: z.string().max(150),
		amount_paise: z.number().int().gte(1),
		cheque_date: z.string(),
		received_on: z.string().optional(),
		notes: z.string().max(500).optional(),
		allocations: z.array(ChequeAllocationDto).optional()
	})
	.passthrough();
