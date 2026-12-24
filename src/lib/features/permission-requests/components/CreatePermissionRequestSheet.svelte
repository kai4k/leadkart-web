<script lang="ts">
	/** Ask for a time-bound permission: a form sheet (the milk `ui/sheet`), never a drawer. */
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { FormSheet, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import { PermissionPicker } from '#lib/features/roles/index.ts';
	import { createPermissionRequestMutation } from '#lib/features/permission-requests/queries.ts';
	import {
		createPermissionRequestSchema,
		PERMISSION_REQUEST_MAX_DAYS
	} from '#lib/features/permission-requests/schemas.ts';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** called with the new request's id (Go's 201), so the page can open it; not called on a 204 */
		onCreated?: (requestId: string) => void;
	};
	let { open = $bindable(false), onOpenChange, onCreated }: Props = $props();

	const mutation = createPermissionRequestMutation();
	// The component outlives the surface: detach the observer(s) when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Request permission"
	description="Temporary access. The request goes to your manager (or a Platform operator if you have none)."
	submitLabel="Submit request"
	schema={createPermissionRequestSchema}
	initial={() => ({ permission: '', duration_days: 30, reason: '' })}
	onSubmit={async (values) => {
		const made = await mutation.mutateAsync(values);
		if (made) onCreated?.(made.request_id);
	}}
	formId="create-permission-request-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<!-- picked, never typed: a name Go does not know is its 422 `permission_unknown` -->
		<PermissionPicker
			label="Permission"
			name="permission"
			requestableOnly
			bind:value={form.values.permission}
			required
			error={form.errors.permission}
		/>
		<NumberInput
			label="Duration (days)"
			name="duration_days"
			min={1}
			max={PERMISSION_REQUEST_MAX_DAYS}
			hint="Leave blank for 7 days."
			bind:value={
				() => form.values.duration_days ?? null, (v) => (form.values.duration_days = v ?? undefined)
			}
			error={form.errors.duration_days}
		/>
		<TextareaField
			label="Reason"
			name="reason"
			singleLine
			rows={4}
			maxlength={1024}
			required
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
