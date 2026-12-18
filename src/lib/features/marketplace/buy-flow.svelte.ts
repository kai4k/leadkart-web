/**
 * The buy of one lead, start to finish: ask (the dialog), request (`POST /marketplace/purchases`), watch the purchase
 * until Go's worker has confirmed it and linked the CRM lead. The pane reads `purchase` and `watch`; nothing here
 * touches the DOM. One flow per open lead (created by the pane, stopped on leave).
 */
import { useQueryClient } from '@tanstack/svelte-query';
import { describeError } from '#lib/api/errors.ts';
import * as api from './api';
import { requestPurchaseMutation } from './mutations';
import { marketplaceKeys } from './queries';
import { createPurchaseWatch, type PurchaseWatch } from './purchase-watch.svelte';

export interface BuyFlow {
	/** the confirmation is open */
	readonly asking: boolean;
	readonly requesting: boolean;
	/** why the request was refused, in a sentence; null while none is */
	readonly error: string | null;
	readonly watch: PurchaseWatch;
	ask(): void;
	cancel(): void;
	buy(leadId: string): Promise<void>;
	stop(): void;
}

export function createBuyFlow(): BuyFlow {
	const client = useQueryClient();
	const mutation = requestPurchaseMutation();
	const watch = createPurchaseWatch({
		read: (id) => api.getPurchase(id),
		// the end of the watch re-reads what a purchase changes: the storefront, the lead, purchases, the account
		onDone: () => void client.invalidateQueries({ queryKey: marketplaceKeys.all })
	});
	let asking = $state(false);
	let error = $state<string | null>(null);

	return {
		get asking() {
			return asking;
		},
		get requesting() {
			return mutation.isPending;
		},
		get error() {
			return error;
		},
		watch,
		ask() {
			error = null;
			asking = true;
		},
		cancel() {
			if (!mutation.isPending) asking = false;
		},
		async buy(leadId) {
			error = null;
			try {
				const answer = await mutation.mutateAsync({ lead_id: leadId });
				asking = false;
				watch.start(answer.id, answer.purchase);
			} catch (e) {
				// a refusal (sold out, allowance, already owned) closes the dialog and the pane says why; the re-read
				// has already corrected the card behind it
				asking = false;
				error = describeError(e);
			}
		},
		stop: watch.stop
	};
}
