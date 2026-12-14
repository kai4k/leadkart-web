/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UserHandoverDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const UserHandoverDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		status: /*#__PURE__*/ z.enum(['running', 'done', 'needs_owner', 'needs_attention']),
		requests_cancelled: /*#__PURE__*/ z.number().int(),
		reports: /*#__PURE__*/ z
			.object({
				to: /*#__PURE__*/ z.string().uuid().optional(),
				moved: /*#__PURE__*/ z.number().int(),
				skipped: /*#__PURE__*/ z.number().int()
			})
			.passthrough(),
		work: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					kind: /*#__PURE__*/ z.enum(['leads', 'tasks']),
					to: /*#__PURE__*/ z.string().uuid().optional(),
					chosen: /*#__PURE__*/ z.enum(['manager', 'member', 'auto', 'fallback']),
					assigned: /*#__PURE__*/ z.number().int(),
					left: /*#__PURE__*/ z.number().int()
				})
				.passthrough()
		)
	})
	.passthrough();
