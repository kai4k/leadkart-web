/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeReturnDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ChequeReturnDto = /*#__PURE__*/ z
	.object({
		presentation: /*#__PURE__*/ z.number().int().gte(1),
		reason: /*#__PURE__*/ z.enum([
			'insufficient_funds',
			'exceeds_arrangement',
			'payment_stopped',
			'account_closed',
			'signature_mismatch',
			'technical'
		]),
		s138_eligible: /*#__PURE__*/ z.boolean(),
		memo_received_on: /*#__PURE__*/ z.string(),
		bank_charge_paise: /*#__PURE__*/ z.number().int(),
		customer_charge_paise: /*#__PURE__*/ z.number().int(),
		charged_order_id: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		notice_sent_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		notice_served_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		settled_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		complaint_filed_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
	})
	.passthrough();
