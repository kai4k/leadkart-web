<script lang="ts">
	import { z } from 'zod';
	import { _ } from 'svelte-i18n';
	import {
		Combobox,
		FormDialog,
		TextareaField,
		type ComboboxOption
	} from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { reasonField } from '#lib/api/request-schema.ts';
	import type { TransferSummary } from '#lib/utils/transfer-summary.ts';

	/**
	 * TransferDialog: hand work (leads, tasks) to a new owner with a reason. ONE dialog for every bulk transfer: the
	 * caller supplies the wording, the member picker and what submitting does. The new owner is searched among the
	 * members Go would accept; a target Go still refuses (422 `assignee_not_eligible`, `same_assignee`) is shown
	 * inline by `FormDialog`, with nothing moved. After a run the dialog stays open and reads the summary.
	 */
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		title: string;
		description: string;
		submitLabel: string;
		formId: string;
		errorLines: Record<number, string>;
		/** What `createMemberPicker()` returns. */
		picker: {
			setQuery: (q: string) => void;
			options: ComboboxOption[];
			loading: boolean;
			failed: boolean;
			emptyState: string;
		};
		onSubmit: (values: { to: string; reason: string }) => Promise<TransferSummary>;
	};
	let {
		open = $bindable(false),
		onOpenChange,
		title,
		description,
		submitLabel,
		formId,
		errorLines,
		picker,
		onSubmit
	}: Props = $props();

	const schema = z.object({ to: z.string().min(1, 'form.required'), reason: reasonField });
</script>

<FormDialog
	bind:open
	{onOpenChange}
	{title}
	{description}
	{submitLabel}
	{schema}
	initial={() => ({ to: '', reason: '' })}
	{onSubmit}
	closeOnSuccess={false}
	{formId}
	{errorLines}
>
	{#snippet fields(form)}
		<Combobox
			label="New owner"
			name="to"
			placeholder={$_('common.typeAName')}
			options={picker.options}
			value={form.values.to}
			onValueChange={(v) => (form.values.to = v)}
			onInput={picker.setQuery}
			loading={picker.loading}
			emptyState={picker.emptyState}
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
		{#if picker.failed}
			<Alert variant="destructive">The search could not be completed. Try again.</Alert>
		{/if}
	{/snippet}
	{#snippet done(summary: TransferSummary)}
		<Alert variant={summary.variant}>
			{summary.message}.
			{#if summary.skipped.length > 0}
				<ul class="mt-2 list-disc ps-5">
					{#each summary.skipped as s, i (i)}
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
