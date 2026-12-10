<script lang="ts">
	import { TextField } from '#lib/components/form/index.ts';
	import ActionForm from '#lib/components/form/ActionForm.svelte';
	import PasswordField from '#lib/components/form/PasswordField.svelte';

	let {
		allowed = true,
		resetOnSuccess = false,
		guardLeave = false
	}: { allowed?: boolean; resetOnSuccess?: boolean; guardLeave?: boolean } = $props();
</script>

<ActionForm
	id="pw"
	action="?/save"
	result={null}
	submitLabel="Save"
	{allowed}
	disallowedReason="No access."
	{resetOnSuccess}
	{guardLeave}
	scoped={false}
>
	<PasswordField label="Current" name="current_password" autocomplete="current-password" />
	<PasswordField label="New" name="new_password" autocomplete="new-password" />
	<TextField label="Name" name="name" value="Asha" />
</ActionForm>
