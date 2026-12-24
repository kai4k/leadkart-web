/**
 * The reorder screen's bulk order: the ticked shortages become one draft purchase order per last supplier. Pure apart
 * from the `send` it is handed.
 */
import type { CommandIds } from '#lib/utils/command-ids.ts';
import type { OrderBody, ReorderSuggestion } from './schemas';
import { reorderLineForm, toOrderBody } from './view-models';

export interface SupplierOrder {
	supplierId: string;
	supplierName: string;
	items: { id: string; name: string; qty: number }[];
	/** some line has no known rate (none bought yet, or the person may not see purchase prices): it is saved at zero */
	unpriced: boolean;
	body: OrderBody;
}

export interface ReorderPlan {
	orders: SupplierOrder[];
	/** names of the ticked items with no supplier: nothing is ordered for them */
	skipped: string[];
}

export function planReorder(picked: readonly ReorderSuggestion[]): ReorderPlan {
	const bySupplier = new Map<string, ReorderSuggestion[]>();
	const skipped: string[] = [];
	for (const s of picked) {
		if (!s.last_supplier_id) skipped.push(s.name);
		else bySupplier.set(s.last_supplier_id, [...(bySupplier.get(s.last_supplier_id) ?? []), s]);
	}
	const orders = [...bySupplier].map(([supplierId, group]) => {
		const lines = group.map(reorderLineForm);
		return {
			supplierId,
			supplierName: group[0]?.last_supplier_name ?? 'Supplier',
			items: lines.map((l) => ({ id: l.item_id, name: l.label, qty: l.ordered_qty })),
			unpriced: group.some((s) => s.last_rate_paise === undefined),
			body: toOrderBody({ supplier_id: supplierId, expected_on: '', notes: '', lines })
		};
	});
	return { orders, skipped };
}

export interface ReorderOutcome {
	made: SupplierOrder[];
	failed: { order: SupplierOrder; error: unknown }[];
}

/**
 * One order after another; one that fails does not stop the rest. Each goes under the command id of its own body, so
 * a retry after a lost answer replays Go's first answer instead of making a second order.
 */
export async function orderEach(
	orders: readonly SupplierOrder[],
	commandIds: CommandIds,
	send: (body: OrderBody, commandId: string) => Promise<unknown>
): Promise<ReorderOutcome> {
	const outcome: ReorderOutcome = { made: [], failed: [] };
	for (const order of orders) {
		try {
			await commandIds.run(JSON.stringify(order.body), (id) => send(order.body, id));
			outcome.made.push(order);
		} catch (error) {
			outcome.failed.push({ order, error });
		}
	}
	return outcome;
}
