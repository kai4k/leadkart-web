/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadBuyerDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadBuyerDto = /*#__PURE__*/ z
	.object({
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		company_name: /*#__PURE__*/ z.string(),
		purchased_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		state: /*#__PURE__*/ z.enum(['pending', 'confirmed']),
		pricing_mode: /*#__PURE__*/ z.enum(['paid', 'complimentary']).nullable(),
		amount_paisa: /*#__PURE__*/ z.number().int().nullable(),
		list_price_paisa: /*#__PURE__*/ z.number().int().nullable()
	})
	.passthrough();
