/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PaymentReminderDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PaymentReminderDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		channel: z.enum(['whatsapp', 'call', 'email', 'visit', 'other']),
		note: z.string(),
		reminded_by: z.string().uuid(),
		reminded_at: z.string().datetime({ offset: true })
	})
	.passthrough();
