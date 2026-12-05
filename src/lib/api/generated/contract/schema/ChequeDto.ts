/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ChequeAllocationDto } from './ChequeAllocationDto';
import { ChequeLegalDto } from './ChequeLegalDto';
import { ChequeReturnDto } from './ChequeReturnDto';

export const ChequeDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		number: z.string().regex(/^[0-9]{6}$/),
		drawee_bank: z.string(),
		drawee_ifsc: z.string(),
		drawee_micr: z.string(),
		drawer_name: z.string(),
		amount_paise: z.number().int(),
		cheque_date: z.string(),
		received_on: z.string(),
		state: z.enum(['in_hand', 'deposited', 'cleared', 'bounced', 'returned', 'settled']),
		presentations: z.number().int().gte(1),
		post_dated: z.boolean(),
		stale_on: z.string(),
		days_to_date: z.number().int(),
		days_to_stale: z.number().int(),
		deposited_on: z.union([z.string(), z.null()]),
		cleared_on: z.union([z.string(), z.null()]),
		bounced_on: z.union([z.string(), z.null()]),
		returned_on: z.union([z.string(), z.null()]),
		returned_reason: z.string(),
		notes: z.string(),
		unallocated_paise: z.number().int(),
		allocations: z.array(ChequeAllocationDto),
		returns: z.array(ChequeReturnDto),
		legal: z.union([ChequeLegalDto, z.null()])
	})
	.passthrough();
