<script lang="ts">
	import { z } from 'zod';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormDialog, OwnerField, TextareaField } from '#lib/components/form/index.ts';
	import TransferResult from '#lib/components/data/TransferResult.svelte';
	import { reasonField } from '#lib/api/form-field-rules.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import type { TransferSummary } from '#lib/utils/transfer-summary.ts';
	import { directReportsQuery, transferReportsMutation } from '../queries';
	import { createDirectoryPicker } from '../directory-picker.svelte';
	import { isTransferTarget, reportsTransferSummary } from '../view-models-lifecycle';
	import type { UserDto } from '../types';
	import type { MemberName } from '../schemas';

	/**
	 * TransferReportsDialog: the prompt a leaver who managed people gets (ADR 0076 L8). Marking them as left is already
	 * done and was never blocked by this; the reports keep their link until someone moves them here.
	 * Defaults to the leaver's own manager (Go's effective manager: no `manager_id` is sent). Each report is
	 * decided as a single manager change, so some can stay: the dialog names them and why. The new manager is a
	 * typeahead over the directory (`GET /users?q=`), never the whole company read into a list.
	 */
	type Props = {
		open: boolean;
		/** The leaver (marked as left; an active or switched-off member may be marked too). */
		user: UserDto | null;
		/** The leaver's own manager, as the names read has them (`undefined` when none or unknown). */
		manager?: { display_name: string; status: MemberName['status'] };
		onOpenChange: (open: boolean) => void;
	};
	let { open = $bindable(false), user, manager, onOpenChange }: Props = $props();

	const schema = z.object({ manager: z.string(), reason: reasonField });

	const mutation = transferReportsMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	// Go's own list of who reports to the leaver, any status (`GET /users?reports_to=`), read while the dialog is open.
	const reportsQuery = directReportsQuery(() => (open ? user?.membership_id : undefined));
	const reports = $derived(reportsQuery.data ?? []);
	// a switched-off member may take the reports: the search reaches every status, `keep` drops the leavers
	const picker = createDirectoryPicker(() => ({
		status: 'all',
		keep: user ? isTransferTarget(user) : () => false
	}));
	// the default is the leaver's own manager while they are with the company; otherwise Go walks up to the nearest one who is
	const defaultLabel = $derived(
		user?.reports_to && manager && manager.status !== 'left'
			? `${manager.display_name} (their manager)`
			: 'Their nearest current manager (default)'
	);

	async function onSubmit(values: z.output<typeof schema>): Promise<TransferSummary | void> {
		if (!user) return;
		const result = await mutation.mutateAsync({
			id: user.membership_id,
			managerId: values.manager || undefined,
			reason: values.reason
		});
		// a report that stayed is one of the leaver's reports: Go's own list names it
		return reportsTransferSummary(result, reports);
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
		<OwnerField
			label="New manager"
			name="manager"
			placeholder={defaultLabel}
			{picker}
			value={form.values.manager}
			onValueChange={(v) => (form.values.manager = v)}
			error={form.errors.manager}
			clearable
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
		<TransferResult {summary} onDone={() => onOpenChange(false)} />
	{/snippet}
</FormDialog>
