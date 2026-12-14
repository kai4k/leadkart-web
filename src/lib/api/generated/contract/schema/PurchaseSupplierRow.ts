/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const PurchaseSupplierRow = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.string(),
		gstin: /*#__PURE__*/ z.string().optional(),
		state_code: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string().optional(),
		payment_terms_days: /*#__PURE__*/ z.number().int().optional(),
		msme_category: /*#__PURE__*/ z.string().optional(),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		incomplete: /*#__PURE__*/ z.boolean(),
		is_active: /*#__PURE__*/ z.boolean(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
