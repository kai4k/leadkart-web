<script lang="ts">
	/** Why a recorded value is being changed: asked by every correction, kept in the audit trail. */
	import { TextareaField } from '#lib/components/form/index.ts';

	let { value = $bindable(), error }: { value: string; error: string | undefined } = $props();
</script>

<TextareaField
	label="Why it is being corrected"
	name="reason"
	bind:value
	{error}
	maxlength={500}
	rows={2}
	required
/>
