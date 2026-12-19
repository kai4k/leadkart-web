<script lang="ts">
	/**
	 * The confirmation before a buy. A purchase is final (no refund, no dispute), so the dialog says what it costs now,
	 * what the allowance will be after, and that it cannot be undone. Focus starts on Cancel; the dialog closes when the
	 * request is answered.
	 */
	import { ConfirmDialog } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import AssignToField from './AssignToField.svelte';
	import type { LeadDetailView } from '../view-models';

	let {
		open,
		lead,
		allowanceAfter,
		loading,
		onConfirm,
		onOpenChange
	}: {
		open: boolean;
		lead: Pick<LeadDetailView, 'title' | 'place' | 'quote'>;
		/** "37 of 50 left after this", when the account has an allowance */
		allowanceAfter?: string;
		loading: boolean;
		onConfirm: (assignTo?: string) => void | Promise<void>;
		onOpenChange: (open: boolean) => void;
	} = $props();

	let assignTo = $state('');
</script>

<ConfirmDialog
	{open}
	{onOpenChange}
	onConfirm={() => onConfirm(assignTo || undefined)}
	{loading}
	title="Buy this lead?"
	confirmLabel={lead.quote.free ? 'Buy for free' : `Buy for ${lead.quote.text}`}
>
	{#snippet body()}
		<div class="flex flex-col gap-2" data-testid="buy-dialog">
			<p>
				<span class="font-medium">{lead.title}</span>{lead.place ? `, ${lead.place}` : ''}
			</p>
			<p>
				{lead.quote.text}{lead.quote.listText ? ` (list price ${lead.quote.listText})` : ''}.
				{#if allowanceAfter}{allowanceAfter}.{/if}
			</p>
			<p class="text-muted-foreground">
				A purchase is final. The lead's contact opens in your Leads.
			</p>
			{#if session.canAny(P.crmLeadsAssign)}
				<AssignToField value={assignTo} onValueChange={(v) => (assignTo = v)} />
			{/if}
		</div>
	{/snippet}
</ConfirmDialog>
