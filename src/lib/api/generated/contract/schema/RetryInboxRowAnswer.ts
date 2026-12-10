/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RetryInboxRowAnswer` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { InboxRow } from './InboxRow';

export const RetryInboxRowAnswer = /*#__PURE__*/ InboxRow.and(
	/*#__PURE__*/ z
		.object({ children_left_open: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()) })
		.partial()
		.passthrough()
);
