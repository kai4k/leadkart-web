/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ConsignmentNoteDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ConsignmentNoteDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid(),
		order_number_display: /*#__PURE__*/ z.string(),
		customer_name: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.enum(['pending', 'dispatched', 'in_transit', 'delivered', 'failed']),
		carrier_name: /*#__PURE__*/ z.string(),
		docket_number: /*#__PURE__*/ z.string().optional(),
		box_count: /*#__PURE__*/ z.number().int().gte(1),
		weight_grams: /*#__PURE__*/ z.number().int().gte(1),
		expected_delivery_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		dispatched_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		in_transit_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		delivered_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		failed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		failure_reason: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid()
	})
	.passthrough();
