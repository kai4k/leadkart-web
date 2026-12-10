/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OpeningReceivableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PaymentDto } from './PaymentDto';

export const OpeningReceivableDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string().optional(),
		kind: z.enum(['bill', 'difference']),
		number: z.string(),
		bill_date: z.string(),
		due_on: z.string(),
		terms_days: z.number().int().gte(0).lte(365),
		bill_amount_paise: z.union([z.number(), z.null()]),
		open_paise: z.number().int(),
		received_paise: z.number().int(),
		credit_applied_paise: z.number().int().gte(0),
		outstanding_paise: z.number().int(),
		status: z.enum(['paid', 'not_due', 'due_soon', 'due_today', 'overdue']),
		days_past_due: z.number().int().gte(0),
		bucket: z.enum(['not_due', '1-30', '31-60', '61-90', '90+']).optional(),
		import_id: z.string().uuid(),
		created_at: z.string().datetime({ offset: true }),
		payments: z.array(PaymentDto)
	})
	.passthrough();
