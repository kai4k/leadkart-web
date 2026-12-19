/** Whether Inventory holds the order's stock, as Go answers it (`order.stock`). */
import { describeMissing } from '#lib/components/feedback/missing-field-copy.ts';
import type { OrderDto } from './schemas.ts';

export type StockTrayVm =
	| { kind: 'moving'; stalled: boolean }
	| { kind: 'short'; lines: { label: string; detail: string }[]; gap?: string };

export function stockTray(o: Pick<OrderDto, 'stock'>): StockTrayVm | null {
	const s = o.stock;
	if (s?.state === 'awaiting') return { kind: 'moving', stalled: s.stalled };
	if (s?.state !== 'short') return null;
	return {
		kind: 'short',
		lines: s.shortfalls.map((l) => ({
			label: `${l.sku} ${l.description}`,
			detail: `${l.available_quantity} of ${l.requested_quantity} in stock`
		})),
		gap: s.gap
			? describeMissing({
					kind: 'batch',
					record_id: s.gap.batch_id,
					record_name: s.gap.batch_number,
					field: s.gap.field,
					action: 'selling'
				})
			: undefined
	};
}
