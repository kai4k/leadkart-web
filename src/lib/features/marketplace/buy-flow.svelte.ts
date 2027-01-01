/**
 * The buy of one lead, start to finish: ask (the dialog), request (`POST /marketplace/purchases`), watch the purchase
 * until Go's worker has confirmed it and linked the CRM lead. The pane reads `purchase` and `watch`; nothing here
 * touches the DOM. One flow per open lead (created by the pane, stopped on leave).
 *
 * Two things a lost answer must not break. The press cannot be entered twice (a second press while one is in flight
 * sends nothing). And when Go committed the purchase but the 201 never arrived, the next press for the same member
 * carries the same command id (Go replays the 201); for another member, or once the page was left, Go answers 409
 * `purchase_pending`: that is "Confirming…"
 * and the lead is re-read so its own purchase is watched; it is never shown as a refusal.
 */
import { createRowSubmit } from '#lib/api/command-submit.ts';
import { useQueryClient } from '@tanstack/svelte-query';
import { ApiError, describeError } from '#lib/api/api-errors.ts';
import type { PurchaseRequested } from './api';
import * as api from './api';
import { requestPurchaseMutation } from './mutations';
import { marketplaceKeys } from './queries';
import { createPurchaseWatch, type PurchaseWatch } from './purchase-watch.svelte';

export interface BuyCore {
	readonly requesting: boolean;
	/** why the request was refused, in a sentence; null while none is */
	readonly error: string | null;
	/** Go says the buy is already going through (a lost answer): shown as Confirming… */
	readonly confirming: boolean;
	/** a member was picked on a press Go answered `purchase_pending`: the earlier request's member stands */
	readonly assigneeKept: boolean;
	buy(leadId: string, assignTo?: string): Promise<boolean>;
}

/** The state machine of one buy, without the framework: its three effects are handed in. */
export function createBuyCore(deps: {
	request: (leadId: string, assignTo?: string) => Promise<PurchaseRequested>;
	watch: Pick<PurchaseWatch, 'start'>;
	/** the purchase exists but its id is not known: re-read the lead, whose own purchase says which to watch */
	onUnknown: (leadId: string) => void;
}): BuyCore {
	let requesting = $state(false);
	let error = $state<string | null>(null);
	let confirming = $state(false);
	let assigneeKept = $state(false);

	return {
		get requesting() {
			return requesting;
		},
		get error() {
			return error;
		},
		get confirming() {
			return confirming;
		},
		get assigneeKept() {
			return assigneeKept;
		},
		async buy(leadId, assignTo) {
			if (requesting) return false;
			requesting = true;
			error = null;
			try {
				const answer = await (assignTo ? deps.request(leadId, assignTo) : deps.request(leadId));
				deps.watch.start(answer.id, answer.purchase);
				return true;
			} catch (e) {
				if (e instanceof ApiError && e.code === 'purchase_pending') {
					confirming = true;
					assigneeKept = Boolean(assignTo);
					deps.onUnknown(leadId);
					return true;
				}
				error = describeError(e);
				return false;
			} finally {
				requesting = false;
			}
		}
	};
}

export interface BuyFlow {
	/** the confirmation is open */
	readonly asking: boolean;
	readonly requesting: boolean;
	readonly error: string | null;
	readonly confirming: boolean;
	readonly assigneeKept: boolean;
	readonly watch: PurchaseWatch;
	ask(): void;
	cancel(): void;
	buy(leadId: string, assignTo?: string): Promise<void>;
	stop(): void;
}

export function createBuyFlow(
	/** the lead being bought, as the screen reads it */
	lead: () => unknown
): BuyFlow {
	const client = useQueryClient();
	const mutation = requestPurchaseMutation();
	// one intent per (lead, member)
	const submit = createRowSubmit(mutation, lead);
	const watch = createPurchaseWatch({
		read: (id) => api.getPurchase(id),
		// the end of the watch re-reads what a purchase changes: the storefront, the lead, purchases, the account
		onDone: () => void client.invalidateQueries({ queryKey: marketplaceKeys.all })
	});
	const core = createBuyCore({
		request: (leadId, assignTo) =>
			submit(
				{
					id: leadId,
					body: { lead_id: leadId, ...(assignTo ? { assign_to_membership_id: assignTo } : {}) }
				},
				`${leadId}:${assignTo ?? ''}`
			),
		watch,
		onUnknown: (leadId) => {
			void client.invalidateQueries({ queryKey: marketplaceKeys.lead(leadId) });
			void client.invalidateQueries({ queryKey: marketplaceKeys.leadsRoot() });
		}
	});
	let asking = $state(false);

	return {
		get asking() {
			return asking;
		},
		get requesting() {
			return core.requesting;
		},
		get error() {
			return core.error;
		},
		get confirming() {
			return core.confirming;
		},
		get assigneeKept() {
			return core.assigneeKept;
		},
		watch,
		ask() {
			asking = true;
		},
		cancel() {
			if (!core.requesting) asking = false;
		},
		async buy(leadId, assignTo) {
			await core.buy(leadId, assignTo);
			// a refusal closes the dialog and the pane says why; the re-read has already corrected the card behind it
			asking = false;
		},
		stop: watch.stop
	};
}
