/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreditApplication` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseCreditApplication = /*#__PURE__*/ z.object({
	id: /*#__PURE__*/ z.string().uuid(),
	party_id: /*#__PURE__*/ z.string().uuid(),
	source_kind: /*#__PURE__*/ z.enum(['payment', 'opening', 'debit_note']),
	source_id: /*#__PURE__*/ z.string().uuid(),
	source_number: /*#__PURE__*/ z.string(),
	target_kind: /*#__PURE__*/ z.enum(['bill', 'opening']),
	target_id: /*#__PURE__*/ z.string().uuid(),
	target_number: /*#__PURE__*/ z.string(),
	amount_paise: /*#__PURE__*/ z.number().int().gte(1),
	applied_on: /*#__PURE__*/ z.string(),
	reverses_id: /*#__PURE__*/ z.string().uuid().optional(),
	reversed_by_id: /*#__PURE__*/ z.string().uuid().optional(),
	reason: /*#__PURE__*/ z.string(),
	created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
	created_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
	created_by_support: /*#__PURE__*/ z.boolean()
});
