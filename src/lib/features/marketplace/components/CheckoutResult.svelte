<script lang="ts">
	/** What a checkout did, one line per lead: requested (Go confirms it in a moment), refused with the sentence, or not tried. */
	import { Alert } from '#lib/components/ui/index.ts';
	import type { LineOutcome } from '../checkout';
	import CartLine from './CartLine.svelte';

	let { outcomes }: { outcomes: readonly LineOutcome[] } = $props();

	const requested = $derived(outcomes.filter((o) => o.kind === 'requested').length);
	const noteOf = (o: LineOutcome): string =>
		o.kind === 'requested'
			? 'Requested. It will be confirmed in My purchases.'
			: o.kind === 'refused'
				? o.text
				: 'Not tried: an earlier lead was refused for the whole account.';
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
