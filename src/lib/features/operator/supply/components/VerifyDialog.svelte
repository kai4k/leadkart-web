<script lang="ts">
	/** Verify and publish: the tier sets the sale limit and price, and the buyer must have said yes. */
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { verifyContactMutation } from '../mutations';
	import { verifyContactSchema, type Tier } from '../schemas';
	import { consentQuestion, verifyBody, verifyDefaults } from '../view-models';
	import TierTermsFields from './TierTermsFields.svelte';

	let {
		open = $bindable(false),
		id,
		tiers
	}: { open?: boolean; id: string; tiers: readonly Tier[] } = $props();

	const save = verifyContactMutation(() => id);
	useResetOnChange(() => open, save);
	const standard = $derived(verifyDefaults(tiers, 'standard'));
</script>

<FormDialog
	formId="contact-verify-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Verify contact"
	submitLabel="Verify"
	schema={verifyContactSchema}
	initial={() => ({
		tier: 'standard' as const,
		sale_limit: standard?.saleLimit ?? 1,
		price_override: '',
		gst_verified: false,
		consent_given: false as unknown as true,
		public_note: ''
	})}
	onSubmit={async (values) => {
		await save.mutateAsync(verifyBody(values));
	}}
>
	{#snippet fields(form)}
		{@const picked = verifyDefaults(tiers, form.values.tier)}
		<TierTermsFields {form} {tiers} />
		<TextareaField
			label="Public note"
			name="public_note"
			bind:value={form.values.public_note}
			hint="Companies see this before they buy."
			error={form.errors.public_note}
			maxlength={500}
		/>
		<Switch
			label="GST verified"
			bind:checked={form.values.gst_verified}
			error={form.errors.gst_verified}
		/>
		<Switch
			label={consentQuestion(form.values.sale_limit ?? picked?.saleLimit ?? 1)}
			hint="Turn on only if the buyer said yes."
			bind:checked={form.values.consent_given}
			error={form.errors.consent_given}
		/>
	{/snippet}
</FormDialog>
