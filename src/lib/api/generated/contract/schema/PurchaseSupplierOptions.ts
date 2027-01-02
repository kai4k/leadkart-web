/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierOptions` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseSupplierOptions = /*#__PURE__*/ z
	.object({
		truncated: /*#__PURE__*/ z.boolean(),
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					name: /*#__PURE__*/ z.string(),
					kind: /*#__PURE__*/ z.string(),
					state_code: /*#__PURE__*/ z.string(),
					is_active: /*#__PURE__*/ z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
