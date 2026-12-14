/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListReportingHistoryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ReportingChangeDto } from './ReportingChangeDto';

export const ListReportingHistoryResponse = /*#__PURE__*/ z
	.object({
		changes: /*#__PURE__*/ z.array(ReportingChangeDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
