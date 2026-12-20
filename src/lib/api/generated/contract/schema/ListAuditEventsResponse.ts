/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListAuditEventsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { AuditEventDto } from './AuditEventDto';

export const ListAuditEventsResponse = /*#__PURE__*/ z
	.object({
		events: /*#__PURE__*/ z.array(AuditEventDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ z.literal('created:desc')
	})
	.passthrough();
