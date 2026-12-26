<script lang="ts">
	/**
	 * Clear a deposited slip: every cheque still in clearing is cleared at once, but the bank may have returned one, so
	 * the ones to leave out are ticked first ("all but these"). A cheque left out stays in clearing, and is handled
	 * on its own page (cleared later, or bounced). Needs `orders.cheques.reconcile`.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
	import { FormDialog } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { clearSlipMutation } from '../queries';
	import { slipClearFormSchema, type DepositSlipDto } from '../schemas';

	type Props = { slip: DepositSlipDto; open: boolean; onOpenChange: (open: boolean) => void };
	let { slip, open = $bindable(false), onOpenChange }: Props = $props();

	const clear = clearSlipMutation();
	useResetOnChange(() => open, clear);
	const submit = createCommandSubmit(clear, () => open);
	const inClearing = $derived((slip.cheques ?? []).filter((c) => c.state === 'deposited'));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Clear this slip"
	description="Every cheque still in clearing is cleared. Tick the ones the bank did not pay: they stay in clearing."
	submitLabel="Clear cheques"
	schema={slipClearFormSchema}
	initial={() => ({ except_cheque_ids: [] as string[] })}
	onSubmit={async (v) => {
		await submit({
			id: slip.id,
			req: v.except_cheque_ids.length > 0 ? { except_cheque_ids: v.except_cheque_ids } : undefined
		});
	}}
	formId="slip-clear-form"
>
	{#snippet fields(form)}
		<CheckboxGroup
			label="Not paid by the bank"
			options={inClearing.map((c) => ({
				id: c.cheque_id,
				label: `${c.drawer_name} · ${c.number}`,
				aside: formatMoney(c.amount_paise)
			}))}
			value={form.values.except_cheque_ids}
			onValueChange={(ids) => (form.values.except_cheque_ids = ids)}
			testId="slip-clear-except"
		/>
	{/snippet}
</FormDialog>
