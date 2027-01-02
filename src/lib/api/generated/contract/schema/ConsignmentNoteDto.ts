/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ConsignmentNoteDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { EwayBillDto } from './EwayBillDto';

export const ConsignmentNoteDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid(),
		order_number_display: /*#__PURE__*/ z.string(),
		customer_name: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.enum([
			'pending',
			'dispatching',
			'dispatch_failed',
			'dispatched',
			'in_transit',
			'delivered',
			'failed',
			'withdrawn'
		]),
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
		correction_reason: /*#__PURE__*/ z.string().optional(),
		dispatch_requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		stalled: /*#__PURE__*/ z.boolean().optional(),
		dispatch_failure: /*#__PURE__*/ z
			.object({
				code: /*#__PURE__*/ z.enum([
					'order_not_invoiced',
					'order_not_dispatchable',
					'order_stock_not_held',
					'order_stock_mismatch',
					'order_stock_expired',
					'payment_gate_not_met'
				]),
				failed_at: /*#__PURE__*/ z.string().datetime({ offset: true })
			})
			.passthrough()
			.optional(),
		packed_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		withdrawn_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		pending_repack: /*#__PURE__*/ z
			.object({
				packed_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
				carrier_name: /*#__PURE__*/ z.string(),
				box_count: /*#__PURE__*/ z.number().int().gte(1),
				weight_grams: /*#__PURE__*/ z.number().int().gte(1),
				expected_delivery_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
			})
			.passthrough()
			.optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid(),
		invoice_number: /*#__PURE__*/ z.string().optional(),
		eway_value_paise: /*#__PURE__*/ z.number().int().optional(),
		eway_bill: /*#__PURE__*/ EwayBillDto.optional(),
		eway_needed: /*#__PURE__*/ z.boolean(),
		eway_enforcement: /*#__PURE__*/ z.enum(['warn', 'block']).optional()
	})
	.passthrough();
