<script lang="ts">
	/**
	 * What a checkout did, one line per lead: requested (Go confirms it in a moment), or refused with the sentence. "Confirmed in My purchases" is said only to a buyer who can open it.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { EARLIER_REQUEST_TEXT, type LineOutcome } from '../checkout';
	import CartLine from './CartLine.svelte';

	let {
		outcomes,
		canSeePurchases
	}: { outcomes: readonly LineOutcome[]; canSeePurchases: boolean } = $props();

	const requested = $derived(outcomes.filter((o) => o.kind === 'requested').length);
	const noteOf = (o: LineOutcome): string => {
		if (o.kind === 'refused') return o.text;
		const lead = o.earlier ? EARLIER_REQUEST_TEXT : 'Requested.';
		return `${lead} It will be confirmed in ${canSeePurchases ? 'My purchases' : 'a moment'}.`;
	};
</script>

<div class="flex flex-col gap-3" data-testid="checkout-result">
	<Alert variant="tray" tone={requested === outcomes.length ? 'info' : 'warning'}>
		{requested} of {outcomes.length} requested.
	</Alert>
	<ul class="divide-border flex flex-col divide-y">
		{#each outcomes as outcome (outcome.leadId)}
			<CartLine leadId={outcome.leadId} note={noteOf(outcome)} />
		{/each}
	</ul>
</div>
