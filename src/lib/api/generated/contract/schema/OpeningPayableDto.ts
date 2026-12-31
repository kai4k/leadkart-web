/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OpeningPayableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const OpeningPayableDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		supplier_name: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.enum(['bill', 'difference', 'on_account']),
		number: /*#__PURE__*/ z.string(),
		bill_date: /*#__PURE__*/ z.string(),
		due_on: /*#__PURE__*/ z.string(),
		terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
		bill_amount_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		open_paise: /*#__PURE__*/ z.number().int(),
		paid_paise: /*#__PURE__*/ z.number().int().gte(0),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		applied_paise: /*#__PURE__*/ z.number().int().gte(0),
		import_id: /*#__PURE__*/ z.string().uuid(),
		version: /*#__PURE__*/ z.number().int().gte(1),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		cancelled_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		cancel_reason: /*#__PURE__*/ z.string()
	})
	.passthrough();
