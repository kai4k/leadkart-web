/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierOptions` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseSupplierOptions = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					name: z.string(),
					kind: z.string(),
					state_code: z.string(),
					is_active: z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
