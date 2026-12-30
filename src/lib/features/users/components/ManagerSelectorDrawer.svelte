<script lang="ts">
	/**
	 * The member's manager: a typeahead over the company directory (`GET /users?q=`, `createDirectoryPicker`), never
	 * the whole company read into a list. Only the members Go would accept are offered (active, strictly more senior:
	 * `isEligibleManager`); clearing the field removes the manager.
	 */
	import { z } from 'zod';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Combobox, FormSheet, TextareaField } from '#lib/components/form/index.ts';
	import { optionalReasonField } from '#lib/api/form-field-rules.ts';
	import { assignManagerMutation, removeManagerMutation } from '#lib/features/users/queries.ts';
	import type { RoleDto, UserDto } from '#lib/features/users/types.ts';
	import type { MemberName } from '#lib/features/users/schemas.ts';
	import { isEligibleManager } from '#lib/features/users/view-models.ts';
	import { displayName } from '#lib/features/auth/index.ts';
	import { ValidationError } from '#lib/api/api-errors.ts';
	import { createDirectoryPicker } from '../directory-picker.svelte';

	type Props = {
		/** The tenant's roles: a member's seniority is the most senior level among theirs. */
		roleList: ReadonlyArray<RoleDto>;
		open: boolean;
		user: UserDto | null;
		/** The manager on record, as the names read has them (`undefined` while unknown). */
		currentManager?: { display_name: string; status: MemberName['status'] };
		onOpenChange: (open: boolean) => void;
	};

	let { roleList, open = $bindable(false), user, currentManager, onOpenChange }: Props = $props();

	const schema = z.object({ manager: z.string(), reason: optionalReasonField });

	// Only the members Go would accept (still with the company, strictly more senior), from what the directory search
	// answers: a switched-off member may be a manager, so the search reaches every status and `keep` drops the leavers.
	const picker = createDirectoryPicker(() => ({
		status: 'all',
		keep: user ? isEligibleManager(user, roleList) : () => false
	}));
	// The manager on record keeps its name in the field even when Go would no longer accept them (they left): the
	// field shows who it is instead of going blank, and leaving it as it is changes nothing.
	const currentLabel = $derived(
		!currentManager
			? 'Current manager (no longer with the company)'
			: currentManager.status !== 'left'
				? currentManager.display_name
				: `${currentManager.display_name} (left, can no longer be assigned)`
	);

	const assignMutation = assignManagerMutation();
	const removeMutation = removeManagerMutation({ inlineErrors: true });
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, assignMutation, removeMutation);

	async function onSubmit(values: z.output<typeof schema>) {
		if (!user) return;
		// unchanged: nothing to send (re-sending a departed manager's id is a refusal from Go)
		if (values.manager === (user.reports_to ?? '')) return;
		try {
			if (values.manager) {
				await assignMutation.mutateAsync({
					id: user.membership_id,
					managerId: values.manager,
					reason: values.reason
				});
			} else if (user.reports_to) {
				await removeMutation.mutateAsync(user.membership_id);
			}
		} catch (err) {
			// the Go field is `manager_id` (or `reports_to`): it belongs on the one field this form has
			if (err instanceof ValidationError) {
				const message = err.fields.manager_id ?? err.fields.reports_to;
				if (message) throw new ValidationError({ manager: message }, err.status);
			}
			throw err;
		}
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={`Manager for ${user ? displayName(user) : 'user'}`}
	description="Used by the org tree and by lists filtered by hierarchy (lead reports, leave approvals)."
	submitLabel="Save"
	{schema}
	initial={() => ({ manager: user?.reports_to ?? '', reason: '' })}
	{onSubmit}
	formId="manager-form"
	errorLines={{
		403: "You don't have permission to change this user's manager.",
		404: 'This member could not be found.',
		409: 'This manager assignment conflicts with an existing one.'
	}}
>
	{#snippet fields(form)}
		<Combobox
			label="Reports to"
			name="manager"
			placeholder="No manager"
			options={picker.options}
			value={form.values.manager}
			selectedLabel={form.values.manager === user?.reports_to ? currentLabel : undefined}
			onValueChange={(v) => (form.values.manager = v)}
			onInput={picker.setQuery}
			loading={picker.loading}
			emptyState={picker.emptyState}
			error={form.errors.manager}
			clearable
		/>
		{#if form.values.manager && form.values.manager !== (user?.reports_to ?? '')}
			<TextareaField
				label="Reason (optional, kept in the member's reporting history)"
				name="reason"
				bind:value={form.values.reason}
				error={form.errors.reason}
				maxlength={500}
			/>
		{/if}
	{/snippet}
</FormSheet>
