/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderReceivableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderReceivableDto = /*#__PURE__*/ z
	.object({
		billed_paise: /*#__PURE__*/ z.number().int(),
		received_paise: /*#__PURE__*/ z.number().int(),
		credited_paise: /*#__PURE__*/ z.number().int(),
		written_off_paise: /*#__PURE__*/ z.number().int(),
		charges_paise: /*#__PURE__*/ z.number().int().gte(0),
		applied_in_paise: /*#__PURE__*/ z.number().int().gte(0),
		applied_out_paise: /*#__PURE__*/ z.number().int().gte(0),
		outstanding_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
