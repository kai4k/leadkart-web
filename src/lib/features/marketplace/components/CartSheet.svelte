<script lang="ts">
	/**
	 * The cart: the leads the buyer picked, what the allowance will be after, and one Checkout. Checkout buys the lines
	 * one after another (`checkoutMutation`) and each line leaves the cart the moment Go has answered it, so the cart is
	 * true at every moment, even if the tab dies mid-run. The run is always visible ("Buying 12 of 50…") and can be
	 * stopped: Stop, closing the sheet or leaving the page ends it at the next line, the lines not yet sent stay in the
	 * cart, marked "Stopped", and a toast says how many. Buying is off, with Go's sentence, while the account blocks it.
	 */
	import { onDestroy } from 'svelte';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { Button, Sheet, toast } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { createCommandIds } from '#lib/utils/command-ids.ts';
	import type { Cart } from '../cart.svelte';
	import { createCheckoutRun } from '../checkout-run.svelte';
	import { checkoutMutation } from '../mutations';
	import CartLine from './CartLine.svelte';
	import CheckoutResult from './CheckoutResult.svelte';

	let {
		open,
		onOpenChange,
		cart,
		block = null,
		allowanceLeft = null
	}: {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		cart: Cart;
		/** why buying is closed today */
		block?: string | null;
		/** the free leads left in the allowance, when it has a total */
		allowanceLeft?: number | null;
	} = $props();

	const phone = usePhoneShell();
	const checkout = checkoutMutation(createCommandIds());
	const run = createCheckoutRun({
		ids: () => cart.ids,
		send: (ids, signal, onLine) => checkout.mutateAsync({ ids, signal, onLine }),
		remove: (id) => cart.remove(id),
		company: () => session.principal?.tenantId ?? '',
		notify: { warn: (t) => toast.warning(t), error: (t) => toast.error(t) }
	});
	// a company switch ends the run at its next line; leaving the page ends it too
	$effect(() => run.syncCompany());
	onDestroy(() => run.destroy());

	const blockText = $derived(
		block ? (codeCopy(block) ?? 'Buying is not available right now.') : ''
	);
	const after = $derived(allowanceLeft === null ? null : Math.max(allowanceLeft - cart.count, 0));
	const over = $derived(allowanceLeft !== null && cart.count > allowanceLeft);
	const canSeePurchases = $derived(session.canAny(P.marketplacePurchasesRead));

	function close(o: boolean) {
		if (run.running) {
			// closing the sheet stops the run; the sheet stays to say how far it got
			run.stop();
			return;
		}
		if (!o) run.clearOutcomes();
		onOpenChange(o);
	}
</script>

<Sheet.Root {open} onOpenChange={close}>
	<Sheet.Content side={phone.current ? 'bottom' : 'right'} size="md">
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>Your cart</Sheet.Title>
			<Sheet.Description>
				{run.outcomes
					? 'What happened to each lead.'
					: 'Buy these leads together. A purchase is final.'}
			</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body class="stack">
			{#if run.running}
				<p role="status" aria-live="polite" class="font-medium" data-testid="checkout-progress">
					{run.stopping ? 'Stopping…' : `Buying ${run.answered} of ${run.total}…`}
				</p>
			{/if}
			{#if run.outcomes && !run.running}
				<CheckoutResult outcomes={run.outcomes} {canSeePurchases} />
			{:else if cart.count === 0}
				<p class="text-muted-foreground" data-testid="cart-empty">
					Your cart is empty. Tick leads in the list and add them here.
				</p>
			{:else}
				<ul class="divide-border flex flex-col divide-y" data-testid="cart-lines">
					{#each cart.ids as leadId (leadId)}
						<CartLine {leadId}>
							{#snippet action()}
								<Button
									size="sm"
									variant="ghost"
									disabled={run.running}
									onclick={() => cart.remove(leadId)}
								>
									Remove
								</Button>
							{/snippet}
						</CartLine>
					{/each}
				</ul>
				{#if after !== null && !run.running}
					<p class="text-muted-foreground text-meta" data-testid="cart-allowance">
						{cart.count} lead{cart.count === 1 ? '' : 's'} · {after} of your free leads left after.
					</p>
				{/if}
				{#if over && !run.running}
					<p class="text-meta" data-testid="cart-over">
						The cart holds more leads than your allowance. Checkout buys in order until it runs out.
					</p>
				{/if}
				{#if blockText}<p class="text-meta" data-testid="cart-block">{blockText}</p>{/if}
			{/if}
		</Sheet.Body>
		<Sheet.Footer class="border-border flex-row justify-end border-t">
			{#if run.running}
				<Button variant="secondary" onclick={run.stop} data-testid="checkout-stop">Stop</Button>
			{:else if run.outcomes}
				<Button onclick={() => close(false)}>Done</Button>
			{:else}
				<Button variant="secondary" onclick={() => close(false)}>Close</Button>
				<Button
					onclick={run.start}
					disabled={cart.count === 0 || Boolean(blockText)}
					data-testid="checkout"
				>
					Checkout
				</Button>
			{/if}
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>
