/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StalledReceiptDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const StalledReceiptDto = /*#__PURE__*/ z
	.object({
		receipt_id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		earmark: /*#__PURE__*/ z.enum(['pending', 'held']),
		waiting_since: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
