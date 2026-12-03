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
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		state: z.enum(['draft', 'placed', 'part_received', 'received', 'short_closed', 'cancelled']),
		expected_on: z.string().optional(),
		notes: z.string().optional(),
		reason: z.string().optional(),
		lines: z.array(PurchaseOrderLine),
		total_paise: z.number().int(),
		receipts: z.array(PurchaseLinkedDoc),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
