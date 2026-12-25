/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `Report` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ReportColumn } from './ReportColumn';
import { ReportRef } from './ReportRef';

export const Report = /*#__PURE__*/ z.object({
	key: /*#__PURE__*/ z.string(),
	title: /*#__PURE__*/ z.string(),
	period: /*#__PURE__*/ z.object({ from: /*#__PURE__*/ z.string(), to: /*#__PURE__*/ z.string() }),
	generated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
	columns: /*#__PURE__*/ z.array(ReportColumn),
	rows: /*#__PURE__*/ z.array(/*#__PURE__*/ z.object({ ref: ReportRef }).partial().passthrough()),
	totals: /*#__PURE__*/ z.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int()),
	row_count: /*#__PURE__*/ z.number().int().gte(0),
	has_more: /*#__PURE__*/ z.boolean(),
	dimensions: /*#__PURE__*/ z
		.array(
			/*#__PURE__*/ z.object({ key: /*#__PURE__*/ z.string(), label: /*#__PURE__*/ z.string() })
		)
		.optional(),
	group: /*#__PURE__*/ z.string().optional(),
	sort: /*#__PURE__*/ z
		.object({ key: /*#__PURE__*/ z.string(), dir: /*#__PURE__*/ z.enum(['asc', 'desc']) })
		.optional(),
	compare_period: /*#__PURE__*/ z
		.object({ from: /*#__PURE__*/ z.string(), to: /*#__PURE__*/ z.string() })
		.optional(),
	compare_totals: /*#__PURE__*/ z
		.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.number().int())
		.optional()
});
