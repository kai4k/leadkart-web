/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DayRegisterResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DayRegisterRowDto } from './DayRegisterRowDto';
import { DayRegisterSummaryDto } from './DayRegisterSummaryDto';

export const DayRegisterResponse = /*#__PURE__*/ z
	.object({
		business_date: /*#__PURE__*/ z.string(),
		items: /*#__PURE__*/ z.array(DayRegisterRowDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		summary: DayRegisterSummaryDto
	})
	.passthrough();
