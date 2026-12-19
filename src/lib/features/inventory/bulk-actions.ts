/**
 * The actions of the medicines list's bulk bar (the shared `BulkActionBar`): deactivate the ticked medicines, or bring
 * them back from the Inactive view. A medicine is never deleted. Each asks first.
 */
import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
import { Ban, CircleCheck } from '#lib/icons/index.ts';
import type { StockView } from './views';

export type ProductBulkKind = 'deactivate' | 'reactivate';

/** Go takes at most this many medicines in one call (400 `too_many_products`). */
export const PRODUCT_BULK_LIMIT = 200;

/** `manage`: the caller may change the catalogue (`inventory.catalog.manage`). */
export function medicineBulkActions(
	access: { manage: boolean; view: StockView },
	run: (kind: ProductBulkKind) => void | Promise<void>
): BulkAction[] {
	if (!access.manage) return [];
	if (access.view === 'inactive') {
		return [
			{
				id: 'reactivate',
				label: 'Reactivate',
				icon: CircleCheck,
				onClick: () => run('reactivate'),
				confirm: {
					title: 'Reactivate these medicines?',
					description: 'They can be sold and stocked again.',
					confirmLabel: 'Reactivate'
				}
			}
		];
	}
	return [
		{
			id: 'deactivate',
			label: 'Deactivate',
			icon: Ban,
			variant: 'danger',
			onClick: () => run('deactivate'),
			confirm: {
				title: 'Deactivate these medicines?',
				description: 'Their records and stock stay. You can reactivate them from Inactive.',
				confirmLabel: 'Deactivate'
			}
		}
	];
}
