<script lang="ts">
	/**
	 * Change the cheques of a DRAFT slip: the same picker as making one, with the slip's cheques ticked. A cheque
	 * ticked off goes back to the to-deposit list; a slip is never left empty. The bank account stays. Needs
	 * `orders.cheques.reconcile`.
	 */
	import { FormSheet } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { chequesToDepositQuery, setSlipChequesMutation } from '../queries';
	import { slipChequesFormSchema, type DepositSlipDto } from '../schemas';
	import { slipPickerRows } from '../view-models';
	import SlipChequesField from './SlipChequesField.svelte';

	type Props = { slip: DepositSlipDto; open: boolean; onOpenChange: (open: boolean) => void };
	let { slip, open = $bindable(false), onOpenChange }: Props = $props();

	const save = setSlipChequesMutation();
	useResetOnChange(() => open, save);
	const cheques = chequesToDepositQuery(() => open);
	const rows = $derived(slipPickerRows(cheques.data?.items ?? [], slip.cheques ?? []));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title={`Change ${slip.number_display}`}
	description={`The cheques going to the bank with this slip, into ${slip.bank_label}. Nothing is deposited until you deposit the slip.`}
	submitLabel="Save cheques"
	schema={slipChequesFormSchema}
	initial={() => ({ cheque_ids: (slip.cheques ?? []).map((c) => c.cheque_id) })}
	onSubmit={async (v) => {
		await save.mutateAsync({ id: slip.id, req: { cheque_ids: v.cheque_ids } });
	}}
	formId="slip-cheques-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<SlipChequesField
			{rows}
			picked={form.values.cheque_ids}
			onPickedChange={(p) => (form.values.cheque_ids = p)}
			pending={cheques.isPending}
			more={cheques.data?.more}
			error={form.errors.cheque_ids}
		/>
	{/snippet}
</FormSheet>
