/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomerStatementDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { StatementBillDto } from './StatementBillDto';
import { StatementEntryDto } from './StatementEntryDto';

export const CustomerStatementDto = /*#__PURE__*/ z.object({
	customer_lead_id: /*#__PURE__*/ z.string().uuid(),
	customer_name: /*#__PURE__*/ z.string(),
	customer_phone_e164: /*#__PURE__*/ z.string().optional(),
	from: /*#__PURE__*/ z.string(),
	to: /*#__PURE__*/ z.string(),
	opening_balance_paise: /*#__PURE__*/ z.number().int(),
	total_debit_paise: /*#__PURE__*/ z.number().int().gte(0),
	total_credit_paise: /*#__PURE__*/ z.number().int().gte(0),
	closing_balance_paise: /*#__PURE__*/ z.number().int(),
	entries: /*#__PURE__*/ z.array(StatementEntryDto),
	open_bills: /*#__PURE__*/ z.array(StatementBillDto),
	as_of: /*#__PURE__*/ z.string().datetime({ offset: true })
});
