/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReportRef` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReportRef = /*#__PURE__*/ z.object({
	kind: /*#__PURE__*/ z.enum(['order', 'bill', 'debit_note']),
	id: /*#__PURE__*/ z.string().uuid()
});
