<script lang="ts">
	/**
	 * Make a deposit slip: pick the company's bank account and the cheques going to the bank today. The slip is a draft
	 * until it is deposited; a cheque is on at most one draft. Cheques not yet due (post-dated) and stale ones are not
	 * offered. Needs `orders.cheques.reconcile`.
	 */
	import { FormSheet, Select } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { bankAccountsQuery } from '#lib/features/company-settings/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { chequesToDepositQuery, createDepositSlipMutation } from '../queries';
	import { slipFormSchema } from '../schemas';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const create = createDepositSlipMutation();
	useResetOnChange(() => open, create);
	const accounts = bankAccountsQuery(() => open);
	const cheques = chequesToDepositQuery(() => open);
	const active = $derived((accounts.data ?? []).filter((a) => a.active));

	let picked = $state<string[]>([]);
	const total = $derived(
		(cheques.data ?? [])
			.filter((c) => picked.includes(c.id))
			.reduce((s, c) => s + c.amount_paise, 0)
	);
	const toggle = (id: string, on: boolean) => {
		picked = on ? [...picked, id] : picked.filter((p) => p !== id);
	};
</script>

<FormSheet
	bind:open
	onOpenChange={(o) => {
		if (!o) picked = [];
		onOpenChange(o);
	}}
	title="Make a deposit slip"
	description="The cheques you are taking to the bank, with the account they go into. Nothing is deposited until you deposit the slip."
	submitLabel="Make slip"
	schema={slipFormSchema}
	initial={() => ({ bank_account_id: active.length === 1 ? active[0].id : '' })}
	onSubmit={async (v) => {
		await create.mutateAsync({ req: { bank_account_id: v.bank_account_id, cheque_ids: picked } });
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

		<fieldset class="stack stack-tight" data-testid="slip-cheques">
			<legend class="h6">Cheques to deposit</legend>
			{#each cheques.data ?? [] as c (c.id)}
				<label class="flex items-center gap-3">
					<Checkbox
						checked={picked.includes(c.id)}
						onCheckedChange={(on) => toggle(c.id, on === true)}
						aria-label={`Cheque ${c.number} of ${c.drawer_name}`}
					/>
					<span class="flex-1">
						<span class="block">{c.drawer_name} · {c.number}</span>
						<span class="text-muted-foreground text-meta">
							{c.drawee_bank} · dated {formatDate(c.cheque_date)}
						</span>
					</span>
					<span>{formatMoney(c.amount_paise)}</span>
				</label>
			{:else}
				<p class="text-muted-foreground text-sm">
					{cheques.isPending ? 'Reading the cheques...' : 'No cheque is ready to deposit.'}
				</p>
			{/each}
			{#if picked.length > 0}
				<p class="text-meta" data-testid="slip-total">
					{picked.length}
					{picked.length === 1 ? 'cheque' : 'cheques'} · {formatMoney(total)}
				</p>
			{/if}
		</fieldset>
	{/snippet}
</FormSheet>
