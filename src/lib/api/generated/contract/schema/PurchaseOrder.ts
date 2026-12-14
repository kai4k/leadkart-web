/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrder` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseLinkedDoc } from './PurchaseLinkedDoc';
import { PurchaseOrderLine } from './PurchaseOrderLine';

export const PurchaseOrder = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		supplier_name: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum([
			'draft',
			'placed',
			'part_received',
			'received',
			'short_closed',
			'cancelled'
		]),
		expected_on: /*#__PURE__*/ z.string().optional(),
		notes: /*#__PURE__*/ z.string().optional(),
		reason: /*#__PURE__*/ z.string().optional(),
		lines: /*#__PURE__*/ z.array(PurchaseOrderLine),
		total_paise: /*#__PURE__*/ z.number().int(),
		receipts: /*#__PURE__*/ z.array(PurchaseLinkedDoc),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
