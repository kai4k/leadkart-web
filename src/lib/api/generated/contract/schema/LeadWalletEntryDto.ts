/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadWalletEntryDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadWalletEntryDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum(['complimentary_use', 'charge']),
		purchase_id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid().nullable(),
		lead: /*#__PURE__*/ z
			.object({ masked_name: /*#__PURE__*/ z.string(), city: /*#__PURE__*/ z.string() })
			.passthrough()
			.nullable(),
		amount_paisa: /*#__PURE__*/ z.number().int(),
		list_price_paisa: /*#__PURE__*/ z.number().int(),
		balance_after_paisa: /*#__PURE__*/ z.number().int(),
		allowance_used_after: /*#__PURE__*/ z.number().int(),
		at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
