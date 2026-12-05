/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderReceivableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderReceivableDto = /*#__PURE__*/ z
	.object({
		billed_paise: z.number().int(),
		received_paise: z.number().int(),
		credited_paise: z.number().int(),
		written_off_paise: z.number().int(),
		charges_paise: z.number().int().gte(0),
		outstanding_paise: z.number().int()
	})
	.passthrough();
