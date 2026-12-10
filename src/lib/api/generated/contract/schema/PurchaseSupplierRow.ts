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
		id: z.string().uuid(),
		name: z.string(),
		kind: z.string(),
		gstin: z.string().optional(),
		state_code: z.string(),
		phone: z.string().optional(),
		payment_terms_days: z.number().int().optional(),
		msme_category: z.string().optional(),
		missing_fields: z.array(MissingFieldGap),
		incomplete: z.boolean(),
		is_active: z.boolean(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
