/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StatementBillDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const StatementBillDto = /*#__PURE__*/ z.object({
	document_kind: /*#__PURE__*/ z.enum(['invoice', 'opening']),
	document_id: /*#__PURE__*/ z.string().uuid(),
	number: /*#__PURE__*/ z.string(),
	date: /*#__PURE__*/ z.string(),
	due_on: /*#__PURE__*/ z.string(),
	amount_paise: /*#__PURE__*/ z.number().int(),
	outstanding_paise: /*#__PURE__*/ z.number().int().gte(1),
	days_overdue: /*#__PURE__*/ z.number().int().gte(0)
});
