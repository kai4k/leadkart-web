<script lang="ts">
	/**
	 * One customer of the Customers list: their credit position (what they owe against their limit, what is overdue,
	 * whether the next order would be held, and, for whoever manages credit, the terms, limit and hold), with the ways
	 * on to what they owe (their invoices and cheques, filtered to them) and their lead. The id is the customer's lead,
	 * a business record.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { customerAccountQuery } from '#lib/features/orders/index.ts';
	import CustomerAccountTray from './CustomerAccountTray.svelte';

	let { id }: { id: string } = $props();

	const query = customerAccountQuery(() => id);
	// a customer's invoices and cheques, in the lists the app already has, filtered to them (a lead is a business record)
	const dueFor = $derived(
		`${resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' })}?customer_lead_id=${id}`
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
		<DetailPane testId="customer-detail">
			{#snippet title()}{a.customer_name || 'Customer'}{/snippet}
			{#snippet meta()}<p>Customer · {a.effective_terms_days}-day terms</p>{/snippet}

			<CustomerAccountTray leadId={id} />

			<LinkedRecords
				label="Related records"
				items={[
					{ href: dueFor, label: 'Their invoices', app: 'payments' as const },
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
	{/snippet}
</QueryState>
