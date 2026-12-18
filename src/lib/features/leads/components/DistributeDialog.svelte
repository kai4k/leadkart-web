<script lang="ts">
	/**
	 * Hand out the unassigned leads picked in the list over several people, evenly: each gets about the same number,
	 * in list order. The people are searched among those Go would accept (`createMemberPicker`); a person Go refuses
	 * is told with the sentence and the others still get theirs. Before sending the dialog says "N leads, about K each
	 * to M people". After a run it stays open and reads who got what (the shared `TransferResult`).
	 */
	import { z } from 'zod';
	import { optionalReasonField } from '#lib/api/request-schema.ts';
	import TransferResult from '#lib/components/data/TransferResult.svelte';
	import { Combobox, FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { Badge, Button } from '#lib/components/ui/index.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import type { TransferSummary } from '#lib/utils/transfer-summary.ts';
	import { distributeMutation } from '../handover/queries';
	import { notMoved, splitEvenly } from '../handover/service';
	import type { HandoverLead } from '../handover/schemas';
	import { distributionSummary } from '../handover/view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the ticked leads, in list order */
		ids: readonly string[];
		/** the rows on screen, to name a skipped lead */
		rows: ReadonlyArray<Pick<HandoverLead, 'id' | 'contact_name'>>;
		/** the leads that did not move, so the list keeps them ticked */
		onDone?: (notMoved: string[]) => void;
	};
	let { open = $bindable(false), onOpenChange, ids, rows, onDone }: Props = $props();

	const mutation = distributeMutation();
	useResetOnChange(() => open, mutation);
	const picker = createMemberPicker('lead', { activeOnly: true });

	// how each picked person was picked (their id is in the form; the name is only for display)
	let names = $state<Record<string, string>>({});
	const memberName = (id: string) => names[id] ?? 'That person';
	const leadName = (id: string) => rows.find((r) => r.id === id)?.contact_name ?? 'A lead';

	const schema = z.object({
		members: z.array(z.string()).min(1, 'Pick at least one person'),
		reason: optionalReasonField
	});
	// Go takes a reason string; the pool has none of its own, so a blank one says what happened
	const DEFAULT_REASON = 'Handed out from the unassigned pool';

	function planText(memberIds: readonly string[]): string {
		const plan = splitEvenly(ids, memberIds);
		if (plan.length === 0) return '';
		const [only] = memberIds;
		if (only !== undefined && memberIds.length === 1)
			return `${ids.length} leads go to ${memberName(only)}.`;
		const most = Math.max(...plan.map((p) => p.leadIds.length));
		return `${ids.length} leads, about ${most} each to ${memberIds.length} people.`;
	}

	async function onSubmit(values: { members: string[]; reason: string }): Promise<TransferSummary> {
		const shares = await mutation.mutateAsync({
			ids,
			members: values.members,
			reason: values.reason.trim() || DEFAULT_REASON
		});
		onDone?.(notMoved(shares));
		return distributionSummary(shares, memberName, leadName);
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Hand out leads"
	description="Share the unassigned leads you picked evenly among the people you choose."
	submitLabel="Hand out"
	{schema}
	initial={() => ({ members: [], reason: '' })}
	{onSubmit}
	closeOnSuccess={false}
	formId="distribute-leads-form"
	errorLines={{ 403: "You don't have permission to assign these leads." }}
>
	{#snippet fields(form)}
		<Combobox
			label="Hand out to"
			name="members"
			placeholder="Type a name"
			options={picker.options.filter((o) => !form.values.members.includes(o.value))}
			value=""
			onValueChange={(id) => {
				if (!id || form.values.members.includes(id)) return;
				names[id] = picker.options.find((o) => o.value === id)?.label ?? 'Team member';
				form.values.members = [...form.values.members, id];
			}}
			onInput={(q) => picker.setQuery(q)}
			loading={picker.loading}
			emptyState={picker.emptyState}
			error={form.errors.members}
			hint="Only people you can assign leads to are listed."
		/>
		{#if form.values.members.length > 0}
			<ul class="flex flex-wrap gap-2" data-testid="distribute-members">
				{#each form.values.members as id (id)}
					<li class="flex items-center gap-1">
						<Badge variant="neutral">{memberName(id)}</Badge>
						<Button
							size="sm"
							variant="ghost"
							aria-label={`Remove ${memberName(id)}`}
							onclick={() => (form.values.members = form.values.members.filter((m) => m !== id))}
						>
							Remove
						</Button>
					</li>
				{/each}
			</ul>
			<p class="text-muted-foreground text-meta" data-testid="distribute-plan">
				{planText(form.values.members)}
			</p>
		{/if}
		<TextareaField
			label="Reason (optional)"
			name="reason"
			maxlength={500}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
	{#snippet done(summary: TransferSummary)}
		<TransferResult {summary} onDone={() => onOpenChange(false)} />
	{/snippet}
</FormDialog>
