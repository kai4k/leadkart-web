/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCompanySettingsHistoryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanySettingsHistoryEntry } from './CompanySettingsHistoryEntry';

export const ListCompanySettingsHistoryResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(CompanySettingsHistoryEntry),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
