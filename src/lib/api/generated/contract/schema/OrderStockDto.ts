/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderStockDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { StockGapDto } from './StockGapDto';
import { StockShortfallDto } from './StockShortfallDto';

export const OrderStockDto = /*#__PURE__*/ z
	.object({
		state: /*#__PURE__*/ z.enum(['none', 'awaiting', 'held', 'short']),
		requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		shortfalls: /*#__PURE__*/ z.array(StockShortfallDto),
		gap: /*#__PURE__*/ StockGapDto.optional(),
		stalled: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
