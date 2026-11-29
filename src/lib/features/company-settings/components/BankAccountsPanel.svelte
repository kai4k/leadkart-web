<script lang="ts">
	/**
	 * The company's bank accounts: where cheques are deposited. The account number is write-only, so a list row shows
	 * only its last four digits. An account is never deleted: deactivating one stops new deposit slips going to it, and
	 * the slips already paid into it keep their label. Reading needs `company_settings.read`; adding and deactivating
	 * need `company_settings.manage` (an operator inside a company can read only).
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { Icon, Landmark, Plus } from '#lib/icons/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import {
		addBankAccountMutation,
		bankAccountsQuery,
		setBankAccountActiveMutation
	} from '../queries';
	import { bankAccountFormSchema } from '../schemas';

	const accounts = bankAccountsQuery();
	const add = addBankAccountMutation();
	const toggle = setBankAccountActiveMutation();
	const canManage = $derived(!session.inTenantContext && session.can(P.companySettingsManage));

	let adding = $state(false);
	useResetOnChange(() => adding, add);
</script>

<section class="stack" aria-label="Bank accounts" data-testid="bank-accounts">
	<div class="flex items-center gap-2">
		<h2 class="h5 flex-1">Bank accounts</h2>
		{#if canManage}
			<Button size="sm" onclick={() => (adding = true)}>
				<Icon icon={Plus} size="xs" /> Add account
			</Button>
		{/if}
	</div>
	<p class="text-muted-foreground text-sm">
		Cheques are deposited into one of these. The full account number is never shown again once
		saved.
	</p>

	<QueryState query={accounts} noun="bank accounts">
		{#snippet children(items)}
			{#each items as a (a.id)}
				<ListRow>
					{#snippet title()}{a.name}{/snippet}
					{#snippet sub()}{a.bank}{a.branch ? `, ${a.branch}` : ''} · {a.ifsc} · {a.account_number_masked}{/snippet}
					{#snippet meta()}
						<Badge variant={a.active ? 'success' : 'neutral'} size="sm"
							>{a.active ? 'Active' : 'Inactive'}</Badge
						>
					{/snippet}
					{#snippet amount()}
						{#if canManage}
							<Button
								size="sm"
								variant="ghost"
								loading={toggle.isPending}
								onclick={() => toggle.mutate({ id: a.id, active: !a.active })}
							>
								{a.active ? 'Deactivate' : 'Reactivate'}
							</Button>
						{/if}
					{/snippet}
				</ListRow>
			{:else}
				<EmptyState
					icon={Landmark}
					title="No bank account yet"
					description="Add the account you deposit cheques into."
				/>
			{/each}
		{/snippet}
	</QueryState>
</section>

<FormDialog
	bind:open={adding}
	onOpenChange={(o) => (adding = o)}
	title="Add a bank account"
	description="Used on deposit slips. The account number is kept but only its last four digits are ever shown."
	submitLabel="Add account"
	schema={bankAccountFormSchema}
	initial={() => ({ name: '', bank: '', branch: '', ifsc: '', account_number: '' })}
	onSubmit={async (v) => {
		await add.mutateAsync({
			body: {
				name: v.name,
				bank: v.bank,
				branch: v.branch || undefined,
				ifsc: v.ifsc.toUpperCase(),
				account_number: v.account_number
			}
		});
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
