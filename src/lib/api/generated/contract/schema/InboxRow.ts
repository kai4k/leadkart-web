/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InboxRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { InboxChild } from './InboxChild';
import { InboxRowSummary } from './InboxRowSummary';

export const InboxRow = /*#__PURE__*/ InboxRowSummary.and(
	/*#__PURE__*/ z
		.object({
			waiting_children: /*#__PURE__*/ z.array(InboxChild).max(100),
			waiting_children_total: /*#__PURE__*/ z.number().int().gte(0)
		})
		.passthrough()
);
