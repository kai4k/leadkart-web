/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MonthRegisterResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MonthRowDto } from './MonthRowDto';
import { MonthSummaryDto } from './MonthSummaryDto';

export const MonthRegisterResponse = /*#__PURE__*/ z
	.object({
		month: /*#__PURE__*/ z.string(),
		items: /*#__PURE__*/ z.array(MonthRowDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		summary: MonthSummaryDto
	})
	.passthrough();
