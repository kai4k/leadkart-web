<script lang="ts">
	/**
	 * One issued invoice, read-only, in the detail pane: who it bills, its lines and totals, the tax by HSN and the
	 * order it came from. Every figure is Go's, as stored with the invoice.
	 */
	import { resolve } from '$app/paths';
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		LINE_TABLE_COLUMNS,
		lineTableFooter,
		lineTableRows,
		placeOfSupplyText,
		TAX_SUMMARY_COLUMNS,
		taxSummaryRows
	} from '#lib/features/orders/index.ts';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import { loadStatementSheet } from '#lib/features/payments/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { invoiceQuery } from '../queries';
	import type { Invoice } from '../schemas';

	let { id }: { id: string } = $props();

	const query = invoiceQuery(() => id);
	let stating = $state(false);

	// the order behind this invoice (its payments and credit notes live there), for a caller who may open it
	const related = (invoice: Invoice) =>
		session.canAny(P.ordersOrdersRead)
			? [
					{
						href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
							kind: 'orders',
							id: invoice.order_id
						}),
						label: 'The order it bills',
						app: 'orders' as const
					}
				]
			: [];
</script>

<QueryState {query} noun="invoice" notFound="This invoice doesn't exist or you don't have access.">
	{#snippet children(invoice)}
		<DetailPane testId="invoice-detail" footer={invoiceFooter}>
			{#snippet title()}{invoice.number_display}{/snippet}
			{#snippet meta()}<p>Invoice · {formatDate(invoice.issued_at)}</p>{/snippet}

			<DescriptionList
				items={[
					{ label: 'Bill to', value: invoice.buyer.name },
					{ label: 'GSTIN', value: invoice.buyer.gstin || '—', mono: true },
					{ label: 'Place of supply', value: placeOfSupplyText(invoice) }
				]}
			/>
			<LinesTable
				heading="Lines of this invoice"
				hideHeading
				testId="line-items"
				columns={LINE_TABLE_COLUMNS}
				rows={lineTableRows(invoice.items)}
				footer={lineTableFooter(invoice)}
			/>
			<LinesTable
				heading="Tax by HSN"
				testId="invoice-tax-lines"
				columns={TAX_SUMMARY_COLUMNS}
				rows={taxSummaryRows(invoice.tax_lines)}
			/>
			<LinkedRecords label="Related records" items={related(invoice)} />
		</DetailPane>

		{#snippet invoiceFooter()}
			<LazyComponent
				load={loadDocumentActions}
				props={{
					source: { kind: 'invoice' as const, id: invoice.id },
					title: 'Tax invoice',
					number: invoice.number_display,
					recipientPhone: invoice.buyer.phone_e164,
					canShare: true
				}}
			/>
			{#if session.canAny(P.ordersPaymentsRead)}
				<Button variant="secondary" onclick={() => (stating = true)}>Statement</Button>
			{/if}
		{/snippet}

		<LazyComponent
			load={loadStatementSheet}
			when={stating}
			onerror={() => (stating = false)}
			props={{
				open: stating,
				onOpenChange: (open: boolean) => (stating = open),
				customerLeadId: invoice.customer_lead_id,
				customerName: invoice.buyer.name,
				recipientPhone: invoice.buyer.phone_e164
			}}
		/>
	{/snippet}
</QueryState>
