/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StockCountDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { StockCountLineDto } from './StockCountLineDto';

export const StockCountDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		state: /*#__PURE__*/ z.enum(['open', 'submitted', 'posted', 'cancelled']),
		line_count: /*#__PURE__*/ z.number().int(),
		counted_count: /*#__PURE__*/ z.number().int(),
		difference_count: /*#__PURE__*/ z.number().int(),
		started_by_name: /*#__PURE__*/ z.string(),
		started_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		submitted_by_name: /*#__PURE__*/ z.string().optional(),
		submitted_by_me: /*#__PURE__*/ z.boolean(),
		submitted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		posted_by_name: /*#__PURE__*/ z.string().optional(),
		posted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancelled_by_name: /*#__PURE__*/ z.string().optional(),
		cancelled_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		return_reason: /*#__PURE__*/ z.string().optional(),
		reversible: /*#__PURE__*/ z.boolean(),
		lines: /*#__PURE__*/ z.array(StockCountLineDto).optional()
	})
	.passthrough();
