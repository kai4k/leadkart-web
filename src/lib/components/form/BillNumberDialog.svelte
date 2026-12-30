<script lang="ts" module>
	import { z } from 'zod';
	import { requiredText } from '#lib/api/form-field-rules.ts';

	const billNumberSchema = z.object({ bill_number: requiredText(100) });
</script>

<script lang="ts">
	/**
	 * BillNumberDialog: add the number of a bill from the old books that an import landed without one (lane OA,
	 * `PATCH /orders/opening-receivables/{id}` and `/purchase/opening-payables/{id}`), on either side. Fill-only: once
	 * added it is never changed, so the dialog says so. The number travels trimmed; Go's refusals carry the field
	 * (`errors.bill_number`: `bill_number_taken`, `field_already_set`, `not_a_bill`) and are said on it.
	 */
	import { _ } from 'svelte-i18n';
	import FormDialog from './FormDialog.svelte';
	import TextField from './TextField.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** whose bill it is: the customer or the supplier */
		party: string;
		onSubmit: (billNumber: string) => Promise<unknown>;
	};
	let { open = $bindable(false), onOpenChange, party, onSubmit }: Props = $props();
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={$_('form.billNumber.title')}
	description={$_('form.billNumber.description', { values: { party } })}
	submitLabel={$_('form.billNumber.title')}
	schema={billNumberSchema}
	initial={() => ({ bill_number: '' })}
	onSubmit={async (v) => {
		await onSubmit(v.bill_number);
	}}
	formId="bill-number-form"
	validateOn="blur"
	errorLines={{ 404: $_('form.billNumber.notFound') }}
>
	{#snippet fields(form)}
		<TextField
			label={$_('form.billNumber.label')}
			name="bill_number"
			bind:value={form.values.bill_number}
			error={form.errors.bill_number}
			hint={$_('form.billNumber.hint')}
			maxlength={100}
			required
		/>
	{/snippet}
</FormDialog>
