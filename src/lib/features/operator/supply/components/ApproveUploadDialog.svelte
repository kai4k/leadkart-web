<script lang="ts">
	/** Verifies every contact of an upload still waiting, on one person's word and without a call. */
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { approveUploadMutation } from '../mutations';
	import { approveUploadSchema, type Tier } from '../schemas';
	import { approveUploadBody, verifyDefaults } from '../view-models';
	import TierTermsFields from './TierTermsFields.svelte';

	let {
		open = $bindable(false),
		id,
		tiers
	}: { open?: boolean; id: string; tiers: readonly Tier[] } = $props();

	const save = approveUploadMutation(() => id);
	useResetOnChange(() => open, save);
	const standard = $derived(verifyDefaults(tiers, 'standard'));
</script>

<FormDialog
	formId="upload-approve-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Approve as verified"
	description="Every contact in this upload that is still waiting is published as a verified lead, with no call and no consent recorded."
	submitLabel="Approve as verified"
	schema={approveUploadSchema}
	initial={() => ({
		tier: 'standard' as const,
		sale_limit: standard?.saleLimit ?? 1,
		price_override: '',
		reason: ''
	})}
	onSubmit={async (values) => {
		await save.mutateAsync(approveUploadBody(values));
	}}
>
	{#snippet fields(form)}
		<TierTermsFields {form} {tiers} />
		<TextareaField
			label="Reason"
			name="reason"
			bind:value={form.values.reason}
			hint="Say how you know these contacts are real."
			error={form.errors.reason}
			maxlength={500}
			required
		/>
	{/snippet}
</FormDialog>
