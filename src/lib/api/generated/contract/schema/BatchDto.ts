/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BatchDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BatchDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		product_id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		batch_number: /*#__PURE__*/ z.string().min(1).max(100),
		manufacture_date: /*#__PURE__*/ z.string().datetime({ offset: true }),
		expiry_month: /*#__PURE__*/ z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
		expiry_date: /*#__PURE__*/ z.string().datetime({ offset: true }),
		manufacturer_name: /*#__PURE__*/ z.string().min(1).max(200),
		manufacturing_licence_number: /*#__PURE__*/ z.string().min(1).max(100),
		mrp_paise: /*#__PURE__*/ z.number().int().gte(0),
		purchase_price_paise: /*#__PURE__*/ z.number().int().gte(0),
		quantity_on_hand: /*#__PURE__*/ z.number().int().gte(0),
		quantity_reserved: /*#__PURE__*/ z.number().int().gte(0),
		quantity_quarantined: /*#__PURE__*/ z.number().int().gte(0),
		quantity_available: /*#__PURE__*/ z.number().int().gte(0),
		quantity_unsellable: /*#__PURE__*/ z.number().int().gte(0),
		sellable: /*#__PURE__*/ z.boolean(),
		last_sellable_day: /*#__PURE__*/ z.string(),
		past_printed_expiry: /*#__PURE__*/ z.boolean(),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
