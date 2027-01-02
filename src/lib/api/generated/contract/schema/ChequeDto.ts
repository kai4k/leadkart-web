/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { ChequeAllocationDto } from './ChequeAllocationDto';
import { ChequeCorrectionDto } from './ChequeCorrectionDto';
import { ChequeLegalDto } from './ChequeLegalDto';
import { ChequeReturnDto } from './ChequeReturnDto';

export const ChequeDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		number: /*#__PURE__*/ z.string().regex(/^[0-9]{6}$/),
		drawee_bank: /*#__PURE__*/ z.string(),
		drawee_ifsc: /*#__PURE__*/ z.string(),
		drawee_micr: /*#__PURE__*/ z.string(),
		drawer_name: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int(),
		cheque_date: /*#__PURE__*/ z.string(),
		received_on: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum([
			'in_hand',
			'deposited',
			'cleared',
			'bounced',
			'returned',
			'settled'
		]),
		presentations: /*#__PURE__*/ z.number().int().gte(1),
		post_dated: /*#__PURE__*/ z.boolean(),
		stale_on: /*#__PURE__*/ z.string(),
		days_to_date: /*#__PURE__*/ z.number().int(),
		days_to_stale: /*#__PURE__*/ z.number().int(),
		deposited_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		cleared_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		bounced_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		returned_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		returned_reason: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string(),
		unallocated_paise: /*#__PURE__*/ z.number().int(),
		allocations: /*#__PURE__*/ z.array(ChequeAllocationDto),
		returns: /*#__PURE__*/ z.array(ChequeReturnDto),
		corrections: /*#__PURE__*/ z.array(ChequeCorrectionDto),
		legal: /*#__PURE__*/ z.union([ChequeLegalDto, /*#__PURE__*/ z.null()])
	})
	.passthrough();
