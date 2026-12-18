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
	import { settledLine, type LineOutcome } from '../checkout';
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
	const run = checkoutMutation(createCommandIds());
	let running = $state(false);
	let answered = $state(0);
	let total = $state(0);
	let outcomes = $state<LineOutcome[] | null>(null);
	let stopping = $state(false);
	let controller: AbortController | undefined;
	function stopRun() {
		stopping = true;
		controller?.abort();
	}
	// leaving the page ends the run at its next line: nothing keeps buying with no screen to show it
	onDestroy(() => controller?.abort());

	const blockText = $derived(
		block ? (codeCopy(block) ?? 'Buying is not available right now.') : ''
	);
	const after = $derived(allowanceLeft === null ? null : Math.max(allowanceLeft - cart.count, 0));
	const over = $derived(allowanceLeft !== null && cart.count > allowanceLeft);
	const canSeePurchases = $derived(session.canAny(P.marketplacePurchasesRead));

	async function checkout() {
		const stop = (controller = new AbortController());
		stopping = false;
		running = true;
		answered = 0;
		total = cart.count;
		outcomes = null;
		try {
			const result = await run.mutateAsync({
				ids: [...cart.ids],
				signal: stop.signal,
				onLine: (line) => {
					answered += 1;
					if (settledLine(line)) cart.remove(line.leadId);
				}
			});
			outcomes = result;
			const unsent = result.filter((o) => o.kind === 'stopped').length;
			if (unsent > 0)
				toast.warning(
					`Checkout stopped. ${unsent} lead${unsent === 1 ? ' is' : 's are'} still in your cart.`
				);
		} catch {
			// the run itself failed (not a line): the lines answered so far already left the cart
			toast.error('Checkout could not finish. The leads not bought are still in your cart.');
		} finally {
			running = false;
		}
	}

	function close(o: boolean) {
		if (running) {
			// closing the sheet stops the run; the sheet stays to say how far it got
			stopRun();
			return;
		}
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
			{#if running}
				<p role="status" aria-live="polite" class="font-medium" data-testid="checkout-progress">
					{stopping ? 'Stopping…' : `Buying ${answered} of ${total}…`}
				</p>
			{/if}
			{#if outcomes && !running}
				<CheckoutResult {outcomes} {canSeePurchases} />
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
									disabled={running}
									onclick={() => cart.remove(leadId)}
								>
									Remove
								</Button>
							{/snippet}
						</CartLine>
					{/each}
				</ul>
				{#if after !== null && !running}
					<p class="text-muted-foreground text-meta" data-testid="cart-allowance">
						{cart.count} lead{cart.count === 1 ? '' : 's'} · {after} of your free leads left after.
					</p>
				{/if}
				{#if over && !running}
					<p class="text-meta" data-testid="cart-over">
						The cart holds more leads than your allowance. Checkout buys in order until it runs out.
					</p>
				{/if}
				{#if blockText}<p class="text-meta" data-testid="cart-block">{blockText}</p>{/if}
			{/if}
		</Sheet.Body>
		<Sheet.Footer class="border-border flex-row justify-end border-t">
			{#if running}
				<Button variant="secondary" onclick={stopRun} data-testid="checkout-stop">Stop</Button>
			{:else if outcomes}
				<Button onclick={() => close(false)}>Done</Button>
			{:else}
				<Button variant="secondary" onclick={() => close(false)}>Close</Button>
				<Button
					onclick={checkout}
					disabled={cart.count === 0 || Boolean(blockText)}
					data-testid="checkout"
				>
					Checkout
				</Button>
			{/if}
		</Sheet.Footer>
	</Sheet.Content>
</Sheet.Root>
