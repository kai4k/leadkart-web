<script lang="ts">
	/**
	 * The company's bank accounts: where cheques are deposited. The account number is write-only, so a list row shows
	 * only its last four digits, and changing an account asks for the number again. An account is never deleted:
	 * deactivating one stops new deposit slips going to it, and the slips already paid into it keep their label. Reading
	 * needs `company_settings.read`; adding, changing and deactivating need `company_settings.manage` (an operator inside
	 * a company can read only).
	 */
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { Landmark } from '#lib/icons/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import {
		addBankAccountMutation,
		bankAccountsQuery,
		setBankAccountActiveMutation,
		updateBankAccountMutation
	} from '../queries';
	import { bankAccountFormSchema, type BankAccount } from '../schemas';
	import { bankAccountRow } from '../view-models-bank-accounts';

	const accounts = bankAccountsQuery();
	const add = addBankAccountMutation();
	const change = updateBankAccountMutation();
	const toggle = setBankAccountActiveMutation();
	const canManage = $derived(session.can(P.companySettingsManage));

	// the one dialog: a new account, or the account being changed
	let editing = $state<BankAccount | 'new' | null>(null);
	const open = $derived(editing !== null);
	useResetOnChange(() => open, add, change);
</script>

<ActiveListSection
	title="Bank accounts"
	data-testid="bank-accounts"
	intro="Cheques are deposited into one of these. The full account number is never shown again once saved."
	query={accounts}
	noun="bank accounts"
	rows={(items) => items.map(bankAccountRow)}
	manage={canManage}
	addLabel="Add account"
	onAdd={() => (editing = 'new')}
	onToggle={(row) => toggle.mutate({ id: row.id, active: !row.active })}
	toggling={(row) => toggle.isPending && toggle.variables?.id === row.id}
	empty={() => ({
		icon: Landmark,
		title: 'No bank account yet',
		description: 'Add the account you deposit cheques into.'
	})}
>
	{#snippet actions(row)}
		<Button size="sm" variant="ghost" onclick={() => (editing = row.account)}>Change</Button>
	{/snippet}
</ActiveListSection>

<FormDialog
	{open}
	onOpenChange={(o) => {
		if (!o) editing = null;
	}}
	title={editing === 'new' || editing === null ? 'Add a bank account' : `Change ${editing.name}`}
	description={editing === 'new' || editing === null
		? 'Used on deposit slips. The account number is kept but only its last four digits are ever shown.'
		: 'The account number is never shown again, so type it again with the rest.'}
	submitLabel={editing === 'new' || editing === null ? 'Add account' : 'Save account'}
	schema={bankAccountFormSchema}
	initial={() => ({
		name: editing && editing !== 'new' ? editing.name : '',
		bank: editing && editing !== 'new' ? editing.bank : '',
		branch: editing && editing !== 'new' ? editing.branch : '',
		ifsc: editing && editing !== 'new' ? editing.ifsc : '',
		account_number: ''
	})}
	onSubmit={async (v) => {
		const body = {
			name: v.name,
			bank: v.bank,
			branch: v.branch || undefined,
			ifsc: v.ifsc.toUpperCase(),
			account_number: v.account_number
		};
		if (editing && editing !== 'new') await change.mutateAsync({ id: editing.id, body });
		else await add.mutateAsync({ body });
	}}
	formId="bank-account-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Name for this account"
			name="name"
			maxlength={100}
			required
			bind:value={() => form.values.name ?? '', (v) => (form.values.name = v)}
			error={form.errors.name}
		/>
		<TextField
			label="Bank"
			name="bank"
			maxlength={100}
			required
			bind:value={() => form.values.bank ?? '', (v) => (form.values.bank = v)}
			error={form.errors.bank}
		/>
		<TextField
			label="Branch (optional)"
			name="branch"
			maxlength={100}
			bind:value={() => form.values.branch ?? '', (v) => (form.values.branch = v)}
			error={form.errors.branch}
		/>
		<TextField
			label="IFSC"
			name="ifsc"
			maxlength={11}
			required
			bind:value={() => form.values.ifsc ?? '', (v) => (form.values.ifsc = v.toUpperCase())}
			error={form.errors.ifsc}
		/>
		<TextField
			label="Account number"
			name="account_number"
			inputmode="numeric"
			maxlength={20}
			required
			autocomplete="off"
			bind:value={() => form.values.account_number ?? '', (v) => (form.values.account_number = v)}
			error={form.errors.account_number}
		/>
	{/snippet}
</FormDialog>
