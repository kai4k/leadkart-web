<script lang="ts">
	/**
	 * Clear a deposited slip: every cheque still in clearing is cleared at once, but the bank may have returned one, so
	 * the ones to leave out are ticked first ("all but these"). A cheque left out stays in clearing, and is handled
	 * on its own page (cleared later, or bounced). Needs `orders.cheques.reconcile`.
	 */
	import { FormDialog } from '#lib/components/form/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { clearSlipMutation } from '../queries';
	import { slipClearFormSchema, type DepositSlipDto } from '../schemas';

	type Props = { slip: DepositSlipDto; open: boolean; onOpenChange: (open: boolean) => void };
	let { slip, open = $bindable(false), onOpenChange }: Props = $props();

	const clear = clearSlipMutation();
	useResetOnChange(() => open, clear);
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
		await clear.mutateAsync({
			id: slip.id,
			req: v.except_cheque_ids.length > 0 ? { except_cheque_ids: v.except_cheque_ids } : undefined
		});
	}}
	formId="slip-clear-form"
>
	{#snippet fields(form)}
		<fieldset class="stack stack-tight" data-testid="slip-clear-except">
			<legend class="h6">Not paid by the bank</legend>
			{#each inClearing as c (c.cheque_id)}
				<label class="flex items-center gap-3">
					<Checkbox
						checked={form.values.except_cheque_ids.includes(c.cheque_id)}
						onCheckedChange={(on) =>
							(form.values.except_cheque_ids = on
								? [...form.values.except_cheque_ids, c.cheque_id]
								: form.values.except_cheque_ids.filter((id) => id !== c.cheque_id))}
						aria-label={`Cheque ${c.number} of ${c.drawer_name} was not paid`}
					/>
					<span class="flex-1">{c.drawer_name} · {c.number}</span>
					<span>{formatMoney(c.amount_paise)}</span>
				</label>
			{/each}
		</fieldset>
	{/snippet}
</FormDialog>
