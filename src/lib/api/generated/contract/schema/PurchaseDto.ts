/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PurchaseLeadDto } from './PurchaseLeadDto';

export const PurchaseDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid(),
		state: /*#__PURE__*/ z.enum(['pending', 'confirmed', 'failed']),
		pricing_mode: /*#__PURE__*/ z.enum(['paid', 'complimentary']).nullable(),
		list_price_paisa: /*#__PURE__*/ z.number().int(),
		amount_paisa: /*#__PURE__*/ z.number().int().nullable(),
		failure_code: /*#__PURE__*/ z.string().nullable(),
		purchased_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		confirmed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		failed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		buyer_membership_id: /*#__PURE__*/ z.string().uuid(),
		crm_lead_id: /*#__PURE__*/ z.string().uuid().nullable(),
		crm_linked_existing: /*#__PURE__*/ z.boolean(),
		lead: /*#__PURE__*/ PurchaseLeadDto.nullable(),
		stalled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
