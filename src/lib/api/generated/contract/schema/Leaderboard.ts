/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Leaderboard` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { SalesBasis } from './SalesBasis';

export const Leaderboard = /*#__PURE__*/ z
	.object({
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string(),
		metric: /*#__PURE__*/ z.string(),
		board: /*#__PURE__*/ z.string(),
		basis: SalesBasis,
		entries: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					rank: /*#__PURE__*/ z.number().int(),
					membership_id: /*#__PURE__*/ z.string(),
					name: /*#__PURE__*/ z.string(),
					value: /*#__PURE__*/ z.number().int()
				})
				.passthrough()
		),
		me: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z
				.object({
					rank: /*#__PURE__*/ z.number().int(),
					of: /*#__PURE__*/ z.number().int(),
					value: /*#__PURE__*/ z.number().int()
				})
				.passthrough(),
			/*#__PURE__*/ z.null()
		]),
		can_view_entries: /*#__PURE__*/ z.boolean(),
		total: /*#__PURE__*/ z.number().int(),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
