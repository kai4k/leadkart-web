<script lang="ts">
	/**
	 * The cart: the leads the buyer picked, what the allowance will be after, and one Checkout. Checkout buys the lines
	 * one after another (Go has one purchase per lead) and then lists what happened to each; the lines the buyer can still
	 * act on stay in the cart. Buying is off, with the sentence, while the allowance blocks it.
	 */
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { Button, Sheet } from '#lib/components/ui/index.ts';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import type { Cart } from '../cart.svelte';
	import { leftInCart, runCheckout, type LineOutcome } from '../checkout';
	import { requestPurchaseMutation } from '../mutations';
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
	const buy = requestPurchaseMutation();
	let running = $state(false);
	let outcomes = $state<LineOutcome[] | null>(null);

	const blockText = $derived(
		block ? (codeCopy(block) ?? 'Buying is not available right now.') : ''
	);
	const after = $derived(allowanceLeft === null ? null : Math.max(allowanceLeft - cart.count, 0));
	const over = $derived(allowanceLeft !== null && cart.count > allowanceLeft);

	async function checkout() {
		running = true;
		const ids = [...cart.ids];
		try {
			const result = await runCheckout(ids, (leadId) => buy.mutateAsync({ lead_id: leadId }));
			outcomes = result;
			cart.keepOnly(leftInCart(result));
		} finally {
			running = false;
		}
	}

	function close(o: boolean) {
		if (running) return;
		if (!o) outcomes = null;
		onOpenChange(o);
	}
</script>

<Sheet.Root {open} onOpenChange={close}>
	<Sheet.Content side={phone.current ? 'bottom' : 'right'} size="md">
		<Sheet.Header class="border-border border-b pe-14">
			<Sheet.Title>Your cart</Sheet.Title>
			<Sheet.Description>
				{outcomes
					? 'What happened to each lead.'
					: 'Buy these leads together. A purchase is final.'}
			</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body class="stack">
			{#if outcomes}
				<CheckoutResult {outcomes} />
			{:else if cart.count === 0}
				<p class="text-muted-foreground" data-testid="cart-empty">
					Your cart is empty. Tick leads in the list and add them here.
				</p>
			{:else}
				<ul class="divide-border flex flex-col divide-y" data-testid="cart-lines">
					{#each cart.ids as leadId (leadId)}
						<CartLine {leadId}>
							{#snippet action()}
								<Button size="sm" variant="ghost" onclick={() => cart.remove(leadId)}>
									Remove
								</Button>
							{/snippet}
						</CartLine>
					{/each}
				</ul>
				{#if after !== null}
					<p class="text-muted-foreground text-meta" data-testid="cart-allowance">
						{cart.count} lead{cart.count === 1 ? '' : 's'} · {after} of your free leads left after.
					</p>
				{/if}
				{#if over}
					<p class="text-meta" data-testid="cart-over">
						The cart holds more leads than your allowance. Checkout buys in order until it runs out.
					</p>
				{/if}
				{#if blockText}<p class="text-meta" data-testid="cart-block">{blockText}</p>{/if}
			{/if}
		</Sheet.Body>
		<Sheet.Footer class="border-border flex-row justify-end border-t">
			{#if outcomes}
				<Button onclick={() => close(false)}>Done</Button>
			{:else}
				<Button variant="secondary" onclick={() => close(false)} disabled={running}>Close</Button>
				<Button
					onclick={checkout}
					disabled={cart.count === 0 || Boolean(blockText)}
					loading={running}
					data-testid="checkout"
				>
					Checkout
				</Button>
			{/if}
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>
