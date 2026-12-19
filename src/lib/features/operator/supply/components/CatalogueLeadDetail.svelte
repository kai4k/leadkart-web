<script lang="ts">
	/** One lead of the catalogue: what a buyer gets, who has bought it, and what staff may still change. */
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import { relistListingMutation, unlistListingMutation } from '../mutations';
	import { listingQuery, tiersQuery } from '../queries';
	import { buyerRow, listingActions, listingFacts, TIER_LABEL } from '../view-models';
	import EditListingSheet from './EditListingSheet.svelte';
	import ReverifyDialog from './ReverifyDialog.svelte';

	let { id }: { id: string } = $props();

	const listing = listingQuery(() => id);
	const tiers = tiersQuery();

	let editing = $state(false);
	let reverifying = $state(false);
	let changing = $state<'unlist' | 'relist'>();
	const unlist = unlistListingMutation(() => id);
	const relist = relistListingMutation(() => id);

	const confirm = $derived(
		changing === 'relist'
			? {
					title: 'Relist lead',
					description: 'Companies can buy this lead again. Say why.',
					confirmLabel: 'Relist',
					variant: 'default' as const,
					run: async (reason: string) => {
						await relist.mutateAsync(reason);
					}
				}
			: {
					title: 'Unlist lead',
					description: 'Companies no longer see it. Those who bought it keep it. Say why.',
					confirmLabel: 'Unlist',
					variant: 'danger' as const,
					run: async (reason: string) => {
						await unlist.mutateAsync(reason);
					}
				}
	);
	const actions = $derived(listing.data ? listingActions(listing.data) : undefined);
	const keys = $derived({ e: actions?.edit ? () => (editing = true) : undefined });
</script>

<QueryState
	query={listing}
	noun="lead"
	notFound="This lead is no longer available."
	skeleton={detailSkeleton}
>
	{#snippet children(l)}
		{@const can = listingActions(l)}
		{@const buyers = l.buyers.map(buyerRow)}
		<DetailPane testId="catalogue-detail" {keys}>
			{#snippet title()}{l.contact_name}{/snippet}
			{#snippet meta()}{[phoneLabel(l.mobile_e164), l.city].filter(Boolean).join(', ')}{/snippet}
			{#snippet badge()}
				<Badge variant={l.listing_state === 'listed' ? 'success' : 'secondary'}>
					{l.listing_state === 'listed' ? 'Listed' : 'Unlisted'}
				</Badge>
				<Badge variant="outline">{TIER_LABEL[l.tier]}</Badge>
				{#if can.unlist}
					<Button variant="ghost" size="sm" onclick={() => (changing = 'unlist')}>Unlist</Button>
				{/if}
			{/snippet}

			{#if l.do_not_contact}
				<Alert variant="tray" tone="danger">
					This number is marked do not contact, so it cannot be relisted or re-verified.
				</Alert>
			{/if}
			{#if l.listing_state === 'unlisted' && l.unlisted_reason}
				<Alert variant="tray" tone="neutral">Unlisted: {l.unlisted_reason}</Alert>
			{/if}
			<DescriptionList items={listingFacts(l)} />
			<div class="flex flex-col gap-2" data-testid="catalogue-buyers">
				<h3 class="heading-sm">Bought by</h3>
				{#if buyers.length === 0}
					<p class="body-sm text-muted-foreground">No company has bought this lead yet.</p>
				{:else}
					<DescriptionList
						items={buyers.map((b) => ({
							label: b.company,
							value: [b.date, b.terms, b.pending ? 'Being confirmed' : '']
								.filter(Boolean)
								.join(', ')
						}))}
					/>
				{/if}
			</div>

			{#snippet footer()}
				<Button variant="ghost" disabled={!tiers.data} onclick={() => (editing = true)}>
					Edit listing
				</Button>
				{#if can.relist}
					<Button variant="secondary" onclick={() => (changing = 'relist')}>Relist</Button>
				{/if}
				{#if can.reverify}
					<Button onclick={() => (reverifying = true)}>Re-verify</Button>
				{/if}
			{/snippet}
		</DetailPane>

		<EditListingSheet bind:open={editing} lead={l} tiers={tiers.data ?? []} />
		<ReverifyDialog bind:open={reverifying} lead={l} />
	{/snippet}
</QueryState>

<ReasonConfirmDialog
	open={changing !== undefined}
	onOpenChange={(next: boolean) => {
		if (!next) changing = undefined;
	}}
	title={confirm.title}
	description={confirm.description}
	variant={confirm.variant}
	confirmLabel={confirm.confirmLabel}
	reasonLabel="Reason"
	reasonRequired
	reasonMaxLength={500}
	messages={{
		failed: 'The listing could not be changed. Try again.',
		forbidden: 'You cannot change this listing.',
		notFound: 'This lead is no longer available.'
	}}
	onConfirm={confirm.run}
/>
