/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportColumn` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReportColumn = /*#__PURE__*/ z.object({
	key: /*#__PURE__*/ z.string(),
	label: /*#__PURE__*/ z.string(),
	kind: /*#__PURE__*/ z.enum(['text', 'date', 'money', 'quantity', 'rate', 'flag']),
	total: /*#__PURE__*/ z.boolean(),
	priority: /*#__PURE__*/ z.number().int().gte(1).lte(3),
	sortable: /*#__PURE__*/ z.boolean().optional(),
	compare: /*#__PURE__*/ z.boolean().optional()
});
