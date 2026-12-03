/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListDepositSlipsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DepositSlipDto } from './DepositSlipDto';

export const ListDepositSlipsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(DepositSlipDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
