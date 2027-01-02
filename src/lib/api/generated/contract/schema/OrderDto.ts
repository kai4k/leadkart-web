/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CancellationDto } from './CancellationDto';
import { HeldMoneyDto } from './HeldMoneyDto';
import { OrderAdvanceDto } from './OrderAdvanceDto';
import { OrderDispatchGateDto } from './OrderDispatchGateDto';
import { OrderLineItemDto } from './OrderLineItemDto';
import { OrderReceivableDto } from './OrderReceivableDto';
import { OrderStockDto } from './OrderStockDto';
import { OrderTokenDto } from './OrderTokenDto';
import { ReceiptEffectDto } from './ReceiptEffectDto';
import { StalledReceiptDto } from './StalledReceiptDto';

export const OrderDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		number_display: /*#__PURE__*/ z.string(),
		stock_state: /*#__PURE__*/ z.enum(['none', 'awaiting', 'held', 'short']),
		stock: /*#__PURE__*/ OrderStockDto.optional(),
		approved_quotation_id: /*#__PURE__*/ z.string().uuid(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		customer_phone_e164: /*#__PURE__*/ z.string().optional(),
		state: /*#__PURE__*/ z.enum([
			'quotation_draft',
			'quotation_approved',
			'token_paid',
			'confirmed',
			'packed',
			'invoiced',
			'dispatching',
			'dispatched',
			'delivered',
			'complete',
			'cancelled'
		]),
		items: /*#__PURE__*/ z.array(OrderLineItemDto),
		subtotal_paise: /*#__PURE__*/ z.number().int(),
		tax_paise: /*#__PURE__*/ z.number().int(),
		grand_total_paise: /*#__PURE__*/ z.number().int(),
		place_of_supply: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		company_state_code: /*#__PURE__*/ z.string().regex(/^[0-9]{2}$/),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0),
		round_off_paise: /*#__PURE__*/ z.number().int().gte(-50).lte(50),
		invoice_id: /*#__PURE__*/ z.string().uuid().optional(),
		consignment_note_id: /*#__PURE__*/ z.string().uuid().optional(),
		confirmed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		packed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		invoiced_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		dispatched_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		delivered_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		completed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancelled_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancellation_reason: /*#__PURE__*/ z.string().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		receivable: /*#__PURE__*/ OrderReceivableDto.optional(),
		token: /*#__PURE__*/ OrderTokenDto.optional(),
		stalled_receipts: /*#__PURE__*/ z.array(StalledReceiptDto).optional(),
		receipt_effects: /*#__PURE__*/ z.array(ReceiptEffectDto).optional(),
		cancellation: /*#__PURE__*/ CancellationDto.optional(),
		held_money: /*#__PURE__*/ HeldMoneyDto.optional(),
		advance: /*#__PURE__*/ OrderAdvanceDto.optional(),
		dispatch_gate: /*#__PURE__*/ OrderDispatchGateDto.optional(),
		stock_release: /*#__PURE__*/ z
			.object({
				requested_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
				stalled: /*#__PURE__*/ z.boolean()
			})
			.passthrough()
			.optional(),
		credit_terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365).optional(),
		credit_override: /*#__PURE__*/ z
			.object({
				by_membership_id: /*#__PURE__*/ z.string().uuid(),
				by_name: /*#__PURE__*/ z.string(),
				reason: /*#__PURE__*/ z.string(),
				at: /*#__PURE__*/ z.string().datetime({ offset: true })
			})
			.passthrough()
			.optional(),
		credit_warnings: /*#__PURE__*/ z
			.array(/*#__PURE__*/ z.enum(['over_limit', 'overdue', 'on_hold']))
			.optional()
	})
	.passthrough();
