/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeSeriesItem` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ChequeAllocationDto } from './ChequeAllocationDto';

export const ChequeSeriesItem = /*#__PURE__*/ z
	.object({
		number: /*#__PURE__*/ z.string().regex(/^[0-9]{6}$/),
		cheque_date: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		allocations: /*#__PURE__*/ z.array(ChequeAllocationDto).optional()
	})
	.passthrough();
