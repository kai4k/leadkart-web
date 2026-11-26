<script lang="ts">
	import { z } from 'zod';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import {
		Combobox,
		FormDialog,
		TextareaField,
		type ComboboxOption
	} from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { reasonField } from '#lib/api/request-schema.ts';
	import {
		memberSearchOptions,
		memberSearchReady,
		membershipSearchQuery
	} from '#lib/features/users/index.ts';
	import { bulkAssignMutation } from '../queries';
	import { bulkAssignSummary, type BulkAssignSummary } from '../view-models';
	import type { HandoverLead } from '../schemas';

	/**
	 * HandoverDialog: give a leaver's leads to a new owner (ADR 0076 L6). Either the leads the person ticked
	 * (`leadIds`) or everything of the leaver (`leadIds` empty: Go moves it in batches). The new owner is searched
	 * among the members Go would accept (`GET /users/search` returns only eligible targets, W5); a target Go still
	 * refuses is a 422 `assignee_not_eligible`, shown inline, with nothing moved.
	 */
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The leaver whose leads move. */
		fromMembershipId: string;
		fromName: string;
		/** Ticked leads; empty = every lead of the leaver. */
		leadIds: readonly string[];
		/** The rows on screen, to name a skipped lead. */
		rows: ReadonlyArray<HandoverLead>;
	};
	let {
		open = $bindable(false),
		onOpenChange,
		fromMembershipId,
		fromName,
		leadIds,
		rows
	}: Props = $props();

	const schema = z.object({ to: z.string().min(1, 'form.required'), reason: reasonField });

	const mutation = bulkAssignMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	let memberQuery = $state('');
	const search = membershipSearchQuery(() => memberQuery);
	const memberOptions = $derived<ComboboxOption[]>(memberSearchOptions(search.data?.members ?? []));

	async function onSubmit(values: z.output<typeof schema>): Promise<BulkAssignSummary> {
		const result = await mutation.mutateAsync(
			leadIds.length > 0
				? { to: values.to, reason: values.reason, leadIds }
				: { to: values.to, reason: values.reason, from: fromMembershipId }
		);
		return bulkAssignSummary(result, rows);
	}

	const what = $derived(
		leadIds.length === 0
			? `every lead of ${fromName}`
			: `${leadIds.length} selected ${leadIds.length === 1 ? 'lead' : 'leads'} of ${fromName}`
	);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Reassign leads"
	description={`Give ${what} to a new owner. Each lead keeps its history, and the move is recorded.`}
	submitLabel="Reassign"
	{schema}
	initial={() => ({ to: '', reason: '' })}
	{onSubmit}
	closeOnSuccess={false}
	formId="handover-form"
	errorLines={{
		403: "You don't have permission to reassign these leads.",
		404: 'These leads could not be found.'
	}}
>
	{#snippet fields(form)}
		<Combobox
			label="New owner"
			name="to"
			placeholder="Type a name…"
			options={memberOptions}
			value={form.values.to}
			onValueChange={(v) => (form.values.to = v)}
			onInput={(q) => (memberQuery = q)}
			loading={search.isFetching}
			emptyState={memberSearchReady(memberQuery)
				? 'No team member matches'
				: 'Type at least two characters'}
			required
			error={form.errors.to}
			hint="Only members you can assign to are listed."
		/>
		<TextareaField
			label="Reason (required, audited)"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			required
		/>
		{#if search.isError}
			<Alert variant="destructive">The search could not be completed. Try again.</Alert>
		{/if}
	{/snippet}
	{#snippet done(summary: BulkAssignSummary)}
		<Alert variant={summary.variant}>
			{summary.message}.
			{#if summary.skipped.length > 0}
				<ul class="mt-2 list-disc ps-5">
					{#each summary.skipped as s (s.name)}
						<li>{s.name}: {s.why}</li>
					{/each}
				</ul>
			{/if}
		</Alert>
		<div class="cluster mt-4">
			<Button onclick={() => onOpenChange(false)}>Done</Button>
		</div>
	{/snippet}
</FormDialog>
