/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WriteOffDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const WriteOffDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		invoice_id: z.string().uuid(),
		number_display: z.string(),
		amount_paise: z.number().int(),
		reason: z.string(),
		approval_request_id: z.string().uuid().optional(),
		issued_at: z.string().datetime({ offset: true })
	})
	.passthrough();
