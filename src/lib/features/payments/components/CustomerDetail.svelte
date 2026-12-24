<script lang="ts">
	/**
	 * One customer of the Customers list: their credit position (what they owe against their limit, what is overdue,
	 * whether the next order would be held, and, for whoever manages credit, the terms, limit and hold), with the ways
	 * on to what they owe (their invoices and cheques, filtered to them) and their lead. The id is the customer's lead,
	 * a business record.
	 */
	import { resolve } from '$app/paths';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { loadCreditToApply, loadRecordReceiptSheet } from '#lib/features/credit/index.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { customerAccountQuery } from '#lib/features/orders/index.ts';
	import { loadStatementSheet } from '../index.ts';
	import CustomerAccountTray from './CustomerAccountTray.svelte';

	let { id }: { id: string } = $props();

	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	let receipting = $state(false);
	const canRead = $derived(session.canAny(P.ordersPaymentsRead));
	let stating = $state(false);
	const query = customerAccountQuery(() => id);
	// a customer's invoices and cheques, in the lists the app already has, filtered to them (a lead is a business record)
	const dueFor = $derived(
		`${resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' })}?customer_lead_id=${id}`
	);
	const receiptsFor = $derived(
		`${resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'receipts' })}?customer_lead_id=${id}`
	);
	const chequesFor = $derived(
		`${resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'to-deposit' })}?customer_lead_id=${id}`
	);
</script>

<QueryState
	{query}
	noun="customer"
	notFound="This customer isn't in your view any more. Refresh the list."
>
	{#snippet children(a)}
		<DetailPane testId="customer-detail" footer={canRecord || canRead ? customerFooter : undefined}>
			{#snippet title()}{a.customer_name || 'Customer'}{/snippet}
			{#snippet meta()}<p>Customer · {a.effective_terms_days}-day terms</p>{/snippet}

			<CustomerAccountTray leadId={id} />

			{#if session.canAny(P.ordersPaymentsRead)}
				<!-- the credit this customer holds and has not set against a bill; nothing while there is none -->
				<LazyComponent
					load={loadCreditToApply}
					props={{
						side: 'customer' as const,
						party: { id, name: a.customer_name },
						overdue: a.overdue_paise > 0,
						canApply: canRecord
					}}
				/>
			{/if}

			<LinkedRecords
				label="Related records"
				items={[
					{ href: dueFor, label: 'Their invoices', app: 'payments' as const },
					{ href: receiptsFor, label: 'Their receipts', app: 'payments' as const },
					{ href: chequesFor, label: 'Their cheques', app: 'payments' as const },
					...(session.canAny(P.crmLeadsRead)
						? [
								{
									href: resolve('/(app)/leads/[id=uuid]', { id }),
									label: a.customer_name || 'Customer',
									app: 'leads' as const
								}
							]
						: [])
				]}
			/>
		</DetailPane>

		{#snippet customerFooter()}
			{#if canRead}
				<Button variant="secondary" onclick={() => (stating = true)}>Statement</Button>
			{/if}
			{#if canRecord}
				<Button onclick={() => (receipting = true)}>Record receipt</Button>
			{/if}
		{/snippet}

		<LazyComponent
			load={loadStatementSheet}
			when={stating}
			onerror={() => (stating = false)}
			props={{
				open: stating,
				onOpenChange: (o: boolean) => (stating = o),
				customerLeadId: id,
				customerName: a.customer_name || 'Customer'
			}}
		/>

		<LazyComponent
			load={loadRecordReceiptSheet}
			when={receipting}
			onerror={() => (receipting = false)}
			props={{
				open: receipting,
				onOpenChange: (o: boolean) => (receipting = o),
				customer: { lead_id: id, name: a.customer_name || 'Customer' }
			}}
		/>
	{/snippet}
</QueryState>
