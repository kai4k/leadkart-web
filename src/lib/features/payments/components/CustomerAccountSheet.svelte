<script lang="ts">
	/**
	 * Change a customer's credit terms, limit and hold. A blank terms or limit is the company's default. The whole
	 * setting is sent against the version that was read: a stale screen is Go's 409 `version_conflict`, which the sheet
	 * shows. Every change needs a reason; it is kept in the account's history. Needs `orders.credit.manage`.
	 */
	import {
		FormSheet,
		NumberInput,
		RadioGroup,
		RadioItem,
		Select,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { setCustomerAccountMutation } from '#lib/features/orders/index.ts';
	import type { CustomerAccountDto } from '#lib/features/orders/schemas.ts';
	import { customerAccountFormSchema } from '../customer-account-form';

	type Props = {
		account: CustomerAccountDto;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { account, open = $bindable(false), onOpenChange }: Props = $props();

	const save = setCustomerAccountMutation();
	useResetOnChange(() => open, save);

	const HOLDS = [
		{ value: 'auto', label: 'Automatic', description: 'Held only when over the limit or overdue.' },
		{ value: 'on', label: 'On hold', description: 'No order is confirmed until this is lifted.' },
		{ value: 'off', label: 'Never held', description: 'Ignore the limit and overdue invoices.' }
	];
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Credit for {account.customer_name || 'this customer'}"
	description="Terms and limit apply to the orders confirmed from now on. A blank value is the company's default."
	submitLabel="Save credit"
	schema={customerAccountFormSchema}
	initial={() => ({
		terms_days: account.terms_days ?? undefined,
		limit_rupees: account.limit_paise === null ? undefined : paiseToRupees(account.limit_paise),
		hold: account.hold,
		hold_reason: account.hold_reason,
		price_tier: account.price_tier ?? 'ptr',
		reason: ''
	})}
	onSubmit={async (v) => {
		await save.mutateAsync({
			leadId: account.customer_lead_id,
			req: {
				terms_days: v.terms_days ?? null,
				limit_paise: v.limit_rupees === undefined ? null : rupeesToPaise(v.limit_rupees),
				hold: v.hold,
				hold_reason: v.hold === 'on' ? v.hold_reason || undefined : undefined,
				price_tier: v.price_tier,
				reason: v.reason,
				expected_version: account.version
			}
		});
	}}
	formId="customer-account-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<NumberInput
			label="Credit terms (days)"
			name="terms_days"
			min={0}
			max={365}
			precision={0}
			hint={account.terms_days === null
				? `Blank keeps the company's default, ${account.effective_terms_days} days.`
				: "Blank goes back to the company's default."}
			bind:value={
				() => form.values.terms_days ?? null, (v) => (form.values.terms_days = v ?? undefined)
			}
			error={form.errors.terms_days}
		/>
		<NumberInput
			label="Credit limit"
			name="limit_rupees"
			prefix="₹"
			min={0}
			precision={2}
			hint="Blank is the company's limit; 0 means no limit."
			bind:value={
				() => form.values.limit_rupees ?? null, (v) => (form.values.limit_rupees = v ?? undefined)
			}
			error={form.errors.limit_rupees}
		/>
		<Select
			label="Buys at"
			options={[
				{ value: 'ptr', label: 'PTR (retailer rate)' },
				{ value: 'pts', label: 'PTS (stockist rate)' }
			]}
			bind:value={form.values.price_tier}
		/>
		<RadioGroup
			label="Hold"
			name="hold"
			bind:value={form.values.hold as string}
			error={form.errors.hold}
		>
			{#each HOLDS as h (h.value)}
				<RadioItem value={h.value} label={h.label} hint={h.description} />
			{/each}
		</RadioGroup>
		{#if form.values.hold === 'on'}
			<TextareaField
				label="Why on hold"
				name="hold_reason"
				maxlength={300}
				rows={2}
				bind:value={() => form.values.hold_reason ?? '', (v) => (form.values.hold_reason = v)}
				error={form.errors.hold_reason}
			/>
		{/if}
		<TextareaField
			label="Reason for this change"
			name="reason"
			required
			maxlength={300}
			rows={2}
			hint="Kept in the account's history."
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
