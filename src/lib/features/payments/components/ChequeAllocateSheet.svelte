<script lang="ts">
	/**
	 * Change what a logged cheque pays: every line can be moved, or, once the cheque has cleared, only what was left
	 * over can go to other orders (what it already paid is money now and stays). Each new line on a cleared cheque is
	 * paid at once. Needs `orders.payments.record`.
	 */
	import { FormSheet } from '#lib/components/form/index.ts';
	import { ValidationError } from '#lib/api/api-errors.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { createAllocation, readsOf } from '../allocation.svelte.ts';
	import { showsData } from '#lib/components/feedback/index.ts';
	import {
		customerChequesQuery,
		customerDuesQuery,
		setChequeAllocationsMutation,
		tokenOrdersQuery
	} from '../queries';
	import { allocateFormSchema, type ChequeDto } from '../schemas';
	import { allocationLabel, editTargets } from '../view-models';
	import AllocationLines from './AllocationLines.svelte';

	type Props = { cheque: ChequeDto; open: boolean; onOpenChange: (open: boolean) => void };
	let { cheque, open = $bindable(false), onOpenChange }: Props = $props();

	const save = setChequeAllocationsMutation();
	useResetOnChange(() => open, save);

	const cleared = $derived(cheque.state === 'cleared');
	// what is read while the sheet is open: the customer's dues, the orders waiting for a token, the other cheques
	const lead = () => (open ? cheque.customer_lead_id : '');
	const dues = customerDuesQuery(lead);
	const tokens = tokenOrdersQuery(lead);
	const others = customerChequesQuery(lead);
	const read = readsOf(dues, tokens, others);

	const targets = $derived(
		editTargets(cheque, dues.data ?? [], tokens.data ?? [], others.data ?? [])
	);
	// the amount the lines can share: the cheque, or the rest of a cleared one
	const share = $derived(cleared ? cheque.unallocated_paise : cheque.amount_paise);
	const allocation = createAllocation({
		targets: () => targets,
		amount: () => share,
		initial: () =>
			cleared
				? undefined
				: Object.fromEntries(cheque.allocations.map((a) => [a.order_id, a.amount_paise]))
	});
</script>

<FormSheet
	bind:open
	onOpenChange={(o) => {
		if (!o) allocation.reset();
		onOpenChange(o);
	}}
	title="Change what it pays"
	description={cleared
		? 'This cheque has cleared. What it paid stays paid; what is left can go to other orders, and is paid at once.'
		: 'Move the amount between invoices and orders. Until the cheque clears, an invoice shows it as promised.'}
	submitLabel="Save"
	schema={allocateFormSchema}
	initial={() => ({})}
	onSubmit={async () => {
		// lines built from reads that are not in would replace the cheque's allocations with nothing
		if (!showsData(read)) {
			throw new ValidationError({ allocations: 'form.errors.duesNotRead' }, 422);
		}
		if (allocation.over) {
			// said on the first line that has an amount (the section above also says it in a tray)
			const line = allocation.lines.find((l) => l.amount_paise > 0);
			throw new ValidationError(
				{ [`allocation-${line?.order_id ?? ''}`]: 'form.errors.allocationOver' },
				422
			);
		}
		const lines = allocation.lines
			.filter((l) => l.amount_paise > 0)
			.map((l) => ({ order_id: l.order_id, amount_paise: l.amount_paise }));
		await save.mutateAsync({
			id: cheque.id,
			// after clearance Go wants the lines it already has exactly as they are, then the new ones
			req: {
				allocations: cleared
					? [
							...cheque.allocations.map((a) => ({
								order_id: a.order_id,
								amount_paise: a.amount_paise
							})),
							...lines
						]
					: lines
			}
		});
	}}
	formId="cheque-allocate-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		{#if cleared && cheque.allocations.length > 0}
			<section class="stack stack-tight" aria-label="Already paid" data-testid="allocations-paid">
				<h3 class="h6">Already paid</h3>
				{#each cheque.allocations as a (a.order_id)}
					<p class="text-meta">{allocationLabel(a)}: {formatMoney(a.amount_paise)}</p>
				{/each}
			</section>
		{/if}
		<AllocationLines
			{allocation}
			total_paise={share}
			{read}
			errors={form.errors}
			nothing={cleared
				? 'No other order is waiting for money. The rest stays on the cheque.'
				: undefined}
		/>
	{/snippet}
</FormSheet>
