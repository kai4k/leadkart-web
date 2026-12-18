/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CancellationDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CancellationDto = /*#__PURE__*/ z
	.object({
		money: /*#__PURE__*/ z.enum(['none', 'keep_as_advance', 'refund']),
		settlement: /*#__PURE__*/ z.enum(['pending', 'settled', 'failed']),
		failure_reason: /*#__PURE__*/ z
			.enum(['refund_dated_before_money', 'refund_exceeds_credit', 'refund_duplicate_reference'])
			.optional(),
		kept_paise: /*#__PURE__*/ z.number().int().gte(0),
		refunded_paise: /*#__PURE__*/ z.number().int().gte(0),
		stalled: /*#__PURE__*/ z.boolean(),
		returned_after_settlement_paise: /*#__PURE__*/ z.number().int().gte(1).optional(),
		transfer_receipt_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
