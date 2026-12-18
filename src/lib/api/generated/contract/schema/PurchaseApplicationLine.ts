/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseApplicationLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseApplicationLine = /*#__PURE__*/ z.object({
	target_kind: /*#__PURE__*/ z.enum(['bill', 'opening']),
	target_id: /*#__PURE__*/ z.string().uuid(),
	amount_paise: /*#__PURE__*/ z.number().int().gte(1)
});
