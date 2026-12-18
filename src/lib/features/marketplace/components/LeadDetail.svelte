<script lang="ts">
	/**
	 * A lead of the storefront in its detail pane: the card's facts, how it is priced, the verification history (dates and
	 * outcomes only, never who called or what was said) and whether the buyer's consent is recorded. The buy itself is
	 * the pane's one action (the footer, `BuyAction`).
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { Badge, DescriptionList } from '#lib/components/ui/index.ts';
	import { leadDetailQuery } from '../queries';
	import { toLeadDetail } from '../view-models';
	import QuoteBreakdown from './QuoteBreakdown.svelte';

	let { id }: { id: string } = $props();
	const detail = leadDetailQuery(() => id);
</script>

<QueryState query={detail} noun="lead" notFound="This lead is no longer on sale.">
	{#snippet children(raw)}
		{@const lead = toLeadDetail(raw)}
		<DetailPane testId="marketplace-lead-detail">
			{#snippet title()}<span data-testid="lead-title">{lead.title}</span>{/snippet}
			{#snippet meta()}
				<p>{[lead.place, lead.state, lead.pincode].filter(Boolean).join(' · ')}</p>
			{/snippet}
			{#snippet badge()}<Badge variant={lead.tier.tone}>{lead.tier.label}</Badge>{/snippet}

			<DescriptionList
				items={[
					{ label: 'Slots', value: lead.slots.text },
					{ label: 'Verified', value: lead.verifiedAgo.replace(/^Verified /, '') },
					{ label: 'About the buyer', value: lead.chips.join(' · '), span: 2 },
					{ label: 'Consent recorded', value: lead.consentRecorded ? 'Yes' : 'No' },
					{ label: 'Note', value: lead.note, span: 2, multiline: true }
				]}
			/>

			<section aria-labelledby="quote-h" class="flex flex-col gap-2">
				<h3 id="quote-h" class="h6">Price</h3>
				<QuoteBreakdown rows={lead.breakdown} />
			</section>

			{#if lead.history.length > 0}
				<section aria-labelledby="history-h" class="flex flex-col gap-2">
					<h3 id="history-h" class="h6">Verification</h3>
					<ul class="flex flex-col gap-1" data-testid="verification-history">
						{#each lead.history as call, i (`${i}-${call.at}-${call.outcome}`)}
							<li class="flex justify-between gap-4">
								<span>{call.at}</span><span class="text-muted-foreground">{call.outcome}</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		</DetailPane>
	{/snippet}
</QueryState>
