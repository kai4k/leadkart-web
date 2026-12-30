<!-- src/lib/features/users/components/MarkAsLeftDialog.svelte -->
<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { z } from 'zod';
	import {
		FormDialog,
		OwnerField,
		RadioGroup,
		RadioItem,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/alert/index.ts';
	import { reasonField } from '#lib/api/form-field-rules.ts';
	import {
		markMemberLeftMutation,
		handoverPreviewQuery,
		memberNamesQuery
	} from '#lib/features/users/queries.ts';
	import type { MemberHandover, UserDto } from '#lib/features/users/types.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createMemberPermissions } from '../member-permissions.svelte.ts';
	import { createMemberPicker } from '../member-picker.svelte';
	import { createDirectoryPicker } from '../directory-picker.svelte';
	import { leaveFieldError } from '../leave-errors';
	import {
		autoHint,
		handoverRequest,
		handoverTrayLines,
		managerChoice,
		nameLookup,
		type WorkTo
	} from '../view-models-handover';

	/**
	 * Mark a member as left and hand their work on (ADR 0077, ADR 0079): an active or a switched-off member. The
	 * dialog shows what the act settles, asks where
	 * the work goes (the team lead, a named member, or the lightest-loaded teammate) and who their reports move
	 * under, then sends it all in the one call: nothing is left to remember afterwards.
	 */
	type Props = {
		open: boolean;
		user: UserDto | null;
		onOpenChange: (open: boolean) => void;
		/**
		 * Called once the member is marked as left (never before, and never blocking it): the page offers
		 * what comes next, e.g. moving the reports of a leaver whose move was skipped (ADR 0076 L8).
		 */
		onLeft?: (user: UserDto) => void;
		/**
		 * What the member holds today, drawn by the route (the leads and tasks features already depend on users, so
		 * this feature cannot read their counts itself): lines for the tray, each an `<li>`.
		 */
		holdings?: Snippet<[MemberHandover]>;
		/** The caller may read leads / tasks (what `holdings` is allowed to ask for). */
		mayReadLeads?: boolean;
		mayReadTasks?: boolean;
	};

	let {
		open = $bindable(false),
		user,
		onOpenChange,
		onLeft,
		holdings,
		mayReadLeads = false,
		mayReadTasks = false
	}: Props = $props();

	// "someone else" needs a named member
	function memberChosen(v: { work_to: WorkTo; work_member: string }): boolean {
		return v.work_to !== 'member' || v.work_member !== '';
	}

	const schema = z
		.object({
			work_to: z.enum(['manager', 'member', 'auto']),
			work_member: z.string(),
			reports_to: z.string(),
			reason: reasonField
		})
		.refine(memberChosen, {
			path: ['work_member'],
			message: 'form.errors.handoverMemberRequired'
		});

	const mutation = markMemberLeftMutation();
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);

	const preview = handoverPreviewQuery(() => (open ? user?.membership_id : undefined));
	const lines = $derived(handoverTrayLines(preview.data));
	// the team lead and the work manager, by name (LVR-M12)
	const chainNames = memberNamesQuery(() =>
		[preview.data?.effective_manager, preview.data?.work_manager].filter((id): id is string =>
			Boolean(id)
		)
	);
	const managerOption = $derived(managerChoice(preview.data, nameLookup(chainNames.data)));
	const may = createMemberPermissions();

	// the pickers offer active members only, never the leaver (Go refuses both with 422 anyway: a receiver must be Active)
	const memberPicker = createMemberPicker('lead', { activeOnly: true });
	const managerPicker = createDirectoryPicker(() => ({
		keep: (m) => m.status === 'active' && m.membership_id !== user?.membership_id
	}));

	// the member just marked as left, until the dialog has closed and the next surface may open
	let left: UserDto | null = null;

	async function onSubmit(values: z.output<typeof schema>) {
		if (!user) return;
		const member = user;
		try {
			await mutation.mutateAsync({
				id: member.membership_id,
				reason: values.reason,
				handover: handoverRequest({
					workTo: values.work_to,
					workMember: values.work_member,
					reportsTo: values.reports_to
				})
			});
		} catch (err) {
			// Go's refusals of the receiver and of the reports' manager land on their fields (LVR-M13)
			throw leaveFieldError(err);
		}
		left = member;
	}

	// The next surface opens only once this dialog's close has been applied to the DOM (`tick`), so it opens into a
	// settled page and focus does not fight the one being restored: no timer, no guess about when that is.
	async function handleOpenChange(next: boolean) {
		onOpenChange(next);
		if (next || !left) return;
		const member = left;
		left = null;
		await tick();
		onLeft?.(member);
	}
</script>

<FormDialog
	bind:open
	onOpenChange={handleOpenChange}
	title="Mark {user ? displayName(user) : 'member'} as left"
	description="A member who has left can't sign in. All open sessions are revoked. Their work goes where you choose below."
	submitLabel="Mark as left"
	submitVariant="destructive"
	{schema}
	initial={() => ({
		work_to: 'manager' as WorkTo,
		work_member: '',
		reports_to: '',
		reason: ''
	})}
	{onSubmit}
	formId="mark-left-form"
	errorLines={{
		403: "You don't have permission to mark this member as left.",
		404: 'This member could not be found.',
		409: 'This member cannot be marked as left right now (for example the last active owner).'
	}}
>
	{#snippet fields(form)}
		{#if lines.length > 0 || (holdings && user)}
			<Alert variant="tray" tone="info" data-testid="handover-counts">
				<ul class="m-0 flex list-none flex-col gap-1 p-0">
					{#each lines as line (line)}
						<li>{line}</li>
					{/each}
					{#if holdings && user}
						{@render holdings({
							membershipId: user.membership_id,
							name: displayName(user),
							leads: mayReadLeads,
							tasks: mayReadTasks
						})}
					{/if}
				</ul>
			</Alert>
		{/if}
		<RadioGroup
			label="Hand their work to"
			value={form.values.work_to}
			onValueChange={(v) => (form.values.work_to = v as WorkTo)}
			name="work_to"
			error={form.errors.work_to}
		>
			<RadioItem value="manager" label={managerOption.label} hint={managerOption.hint} />
			{#if may.pickReceiver}
				<RadioItem value="member" label="Someone else" />
			{/if}
			<RadioItem
				value="auto"
				label="Auto-assign"
				hint={autoHint(preview.data)}
				disabled={preview.data?.auto_candidates === 0}
			/>
		</RadioGroup>
		{#if form.values.work_to === 'member'}
			<OwnerField
				label="New owner of their leads and tasks"
				name="work_member"
				placeholder="Search a team member"
				picker={memberPicker}
				value={form.values.work_member}
				onValueChange={(v) => (form.values.work_member = v)}
				error={form.errors.work_member}
				required
				hint="Must be able to work leads and tasks."
			/>
		{/if}
		{#if (preview.data?.direct_reports ?? 0) > 0}
			<OwnerField
				label="Their reports move under"
				name="reports_to"
				placeholder="Their team lead (default)"
				picker={managerPicker}
				value={form.values.reports_to}
				onValueChange={(v) => (form.values.reports_to = v)}
				error={form.errors.reports_to}
				clearable
			/>
		{/if}
		<TextareaField
			label="Reason (required, audited)"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			required
		/>
	{/snippet}
</FormDialog>
