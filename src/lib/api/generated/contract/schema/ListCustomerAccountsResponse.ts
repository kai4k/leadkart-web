/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCustomerAccountsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CustomerAccountRowDto } from './CustomerAccountRowDto';

export const ListCustomerAccountsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(CustomerAccountRowDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
