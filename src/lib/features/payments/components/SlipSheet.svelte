<script lang="ts">
	/**
	 * Make a deposit slip: pick the company's bank account and the cheques going to the bank today. The slip is a draft
	 * until it is deposited; a cheque is on at most one draft. Cheques not yet due (post-dated) and stale ones are not
	 * offered, and a slip is never made empty. Needs `orders.cheques.reconcile`.
	 */
	import { FormSheet, Select } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import { bankAccountsQuery } from '#lib/features/company-settings/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { chequesToDepositQuery, createDepositSlipMutation } from '../queries';
	import { slipFormSchema } from '../schemas';
	import { slipPickerRows } from '../view-models';
	import SlipChequesField from './SlipChequesField.svelte';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const create = createDepositSlipMutation();
	useResetOnChange(() => open, create);
	const accounts = bankAccountsQuery(() => open);
	const cheques = chequesToDepositQuery(() => open);
	const active = $derived((accounts.data ?? []).filter((a) => a.active));
	const rows = $derived(slipPickerRows(cheques.data?.items ?? []));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Make a deposit slip"
	description="The cheques you are taking to the bank, with the account they go into. Nothing is deposited until you deposit the slip."
	submitLabel="Make slip"
	schema={slipFormSchema}
	initial={() => ({
		bank_account_id: active.length === 1 ? active[0].id : '',
		cheque_ids: [] as string[]
	})}
	onSubmit={async (v) => {
		await create.mutateAsync({
			req: { bank_account_id: v.bank_account_id, cheque_ids: v.cheque_ids }
		});
	}}
	formId="deposit-slip-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Bank account"
			name="bank_account_id"
			required
			placeholder="Choose an account"
			bind:value={form.values.bank_account_id as string}
			options={active.map((a) => ({
				value: a.id,
				label: `${a.name} (${a.account_number_masked})`
			}))}
			error={form.errors.bank_account_id}
		/>
		{#if accounts.isSuccess && active.length === 0}
			<Alert variant="warning">
				No active bank account. Add one in Settings, under Tenant settings, Bank accounts.
			</Alert>
		{/if}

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
