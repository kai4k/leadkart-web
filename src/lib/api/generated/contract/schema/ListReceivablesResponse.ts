/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListReceivablesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ListSort } from './ListSort';
import { ReceivableDto } from './ReceivableDto';

export const ListReceivablesResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(ReceivableDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ ListSort.regex(/^[a-z][a-z0-9_]*(:(asc|desc))?$/)
	})
	.passthrough();
