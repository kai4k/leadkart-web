/**
 * The actions of the consignment notes list's bulk bar (the shared `BulkActionBar`): mark the ticked notes dispatched.
 * Offered in the Pending view only; it opens the sheet that asks each note's docket.
 */
import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
import { Truck } from '#lib/icons/index.ts';
import type { DispatchView } from './view-models';

/** Go takes at most this many notes in one call (400 `too_many_consignment_notes`). */
export const DISPATCH_BULK_LIMIT = 100;

/** `manage`: the caller may work the notes (`dispatch.consignment_notes.manage`). */
export function dispatchBulkActions(
	access: { manage: boolean; view: DispatchView },
	open: () => void
): BulkAction[] {
	if (!access.manage || access.view !== 'pending') return [];
	return [
		{
			id: 'dispatch',
			label: 'Mark dispatched',
			shortLabel: 'Dispatch',
			icon: Truck,
			onClick: open
		}
	];
}
