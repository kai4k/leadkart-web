/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceivableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReceivableDto = /*#__PURE__*/ z
	.object({
		invoice_id: z.string().uuid(),
		order_id: z.string().uuid(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		customer_phone_e164: z.string(),
		invoice_number: z.string(),
		issued_at: z.string().datetime({ offset: true }),
		due_on: z.string(),
		status: z.enum(['paid', 'not_due', 'due_soon', 'due_today', 'overdue']),
		days_past_due: z.number().int().gte(0),
		bucket: z.enum(['not_due', '1-30', '31-60', '61-90', '90+']),
		billed_paise: z.number().int(),
		received_paise: z.number().int(),
		credited_paise: z.number().int(),
		written_off_paise: z.number().int(),
		charges_paise: z.number().int().gte(0),
		outstanding_paise: z.number().int(),
		in_cheques_paise: z.number().int(),
		last_reminded_at: z.union([z.string(), z.null()])
	})
	.passthrough();
