<script lang="ts">
	import { z } from 'zod';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { reasonField } from '#lib/api/request-schema.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { directReportsQuery, transferReportsMutation } from '../queries';
	import { transferSummary, transferTargets, type TransferSummary } from '../view-models-lifecycle';
	import type { UserDto } from '../types';

	/**
	 * TransferReportsDialog: the prompt a leaver who managed people gets (ADR 0076 L8). Deactivation is already
	 * done and was never blocked by this; the reports keep their link until someone moves them here.
	 * Defaults to the leaver's own manager (Go's effective manager: no `manager_id` is sent). Each report is
	 * decided as a single manager change, so some can stay: the dialog names them and why.
	 */
	type Props = {
		open: boolean;
		/** The leaver (active or inactive). */
		user: UserDto | null;
		/** Every member of the company, inactive included: reports and the new manager are read from it. */
		roster: ReadonlyArray<UserDto>;
		onOpenChange: (open: boolean) => void;
	};
	let { open = $bindable(false), user, roster, onOpenChange }: Props = $props();

	const schema = z.object({ manager: z.string(), reason: reasonField });

	const mutation = transferReportsMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	// Go's own list of who reports to the leaver, any status (`GET /users?reports_to=`), read while the dialog is open.
	const reportsQuery = directReportsQuery(() => (open ? user?.membership_id : undefined));
	const reports = $derived(reportsQuery.data ?? []);
	const targets = $derived(user ? transferTargets(user, roster) : []);
	// the default is the leaver's own manager when they are active; otherwise Go walks up to the nearest active one
	const ownManager = $derived(
		user?.reports_to
			? roster.find((m) => m.membership_id === user.reports_to && m.status === 'active')
			: undefined
	);
	const defaultLabel = $derived(
		ownManager
			? `${displayName(ownManager)} (their manager)`
			: 'Their nearest active manager (default)'
	);

	async function onSubmit(values: z.output<typeof schema>): Promise<TransferSummary | void> {
		if (!user) return;
		const result = await mutation.mutateAsync({
			id: user.membership_id,
			managerId: values.manager || undefined,
			reason: values.reason
		});
		return transferSummary(result, [...reports, ...roster]);
	}

	const count = $derived(
		reportsQuery.isPending
			? 'People report'
			: reports.length === 1
				? '1 person reports'
				: `${reports.length} people report`
	);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`Move ${user ? displayName(user) : 'member'}'s reports`}
	description={user ? `${count} to ${displayName(user)}. Pick who they report to now.` : undefined}
	submitLabel="Move reports"
	{schema}
	initial={() => ({ manager: '', reason: '' })}
	{onSubmit}
	closeOnSuccess={false}
	formId="transfer-reports-form"
	errorLines={{
		403: "You don't have permission to change these members' managers.",
		404: 'This member could not be found.'
	}}
>
	{#snippet fields(form)}
		<Select
			label="New manager"
			name="manager"
			bind:value={form.values.manager}
			error={form.errors.manager}
			options={[
				{ value: '', label: defaultLabel },
				...targets.map((m) => ({ value: m.membership_id, label: displayName(m) }))
			]}
		/>
		<TextareaField
			label="Reason (required, audited)"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			required
		/>
	{/snippet}
	{#snippet done(summary: TransferSummary)}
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
