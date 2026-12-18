<script lang="ts">
	/**
	 * One supplier, in the detail pane: who they are, what you owe them, what they hold to your credit, and their ledger
	 * (every bill, payment and return, newest first). A supplier is never deleted: it is made inactive, and an inactive
	 * supplier cannot be put on a new order but keeps its history.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { loadMissingFieldsTray } from '#lib/components/feedback/lazy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import PagedList from '#lib/components/data/PagedList.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadCreditToApply } from '#lib/features/credit/index.ts';
	import { createContactText, createDialogState } from '#lib/hooks/index.ts';
	import ContactActions from '#lib/components/data/ContactActions.svelte';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { stateText } from '#lib/utils/gst-states.ts';
	import {
		payablesOfSupplierQuery,
		setSupplierActiveMutation,
		supplierLedger,
		supplierQuery
	} from '../queries';
	import type { Supplier } from '../schemas';
	import { activeTone, KIND_LABEL, LEDGER_LABEL } from '../view-models';

	let { id }: { id: string } = $props();

	const query = supplierQuery(() => id);
	// the money of a supplier (what is owed, the ledger) is for those who may read bills or payments: the godown, which
	// picks a supplier for a receipt, sees neither, and Go answers the ledger 403 to it
	const mayReadMoney = $derived(session.canAny(P.purchaseBillsRead, P.purchasePaymentsRead));
	const ledger = supplierLedger(
		() => id,
		() => mayReadMoney
	);
	// a bill of this supplier is overdue (Go's own count of days past due): the credit tray turns to a warning
	const payables = payablesOfSupplierQuery(
		() => id,
		() => mayReadMoney
	);
	const overdue = $derived((payables.data ?? []).some((p) => p.days_past_due > 0));
	const setActive = setSupplierActiveMutation();
	const edit = createDialogState();
	const pay = createDialogState();
	const mayManage = $derived(session.canAny(P.purchaseSuppliersManage));
	const mayPay = $derived(session.canAny(P.purchasePaymentsRecord));

	function facts(s: Supplier): DescriptionItem[] {
		return [
			{ label: 'Kind', value: KIND_LABEL[s.kind] ?? s.kind },
			{ label: 'GSTIN', value: s.gstin, mono: true },
			{ label: 'PAN', value: s.pan, mono: true },
			{ label: 'State', value: stateText(s.state_code) },
			{ label: 'Phone', value: s.phone },
			{ label: 'Email', value: s.email },
			{
				label: 'Payment terms',
				value: s.payment_terms_days != null ? `${s.payment_terms_days} days` : null
			},
			{
				label: 'MSME',
				value: s.msme_category
					? `${s.msme_category}${s.msme_udyam ? ` · ${s.msme_udyam}` : ''}`
					: 'Not registered'
			},
			{ label: 'Drug licence', value: s.drug_licence, mono: true },
			{ label: 'Manufacturing licence', value: s.mfg_licence, mono: true },
			{ label: 'Address', value: s.address, span: 2, multiline: true }
		];
	}
	const contactText = createContactText();
</script>

<QueryState
	{query}
	noun="supplier"
	notFound="This supplier doesn't exist or you don't have access."
>
	{#snippet children(s)}
		{@const tone = activeTone(s.is_active)}
		<DetailPane testId="supplier-detail" footer={mayManage || mayPay ? supplierFooter : undefined}>
			{#snippet title()}{s.name}{/snippet}
			{#snippet meta()}<p>Supplier · added {formatDate(s.created_at)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={tone.variant}>{tone.label}</Badge>
				<ContactActions
					size="md"
					phone={s.phone}
					name={s.name}
					whatsappText={contactText.greeting(s.name)}
				/>
			{/snippet}

			{#if s.outstanding_paise !== undefined || s.on_account_paise !== undefined}
				<dl class="grid grid-cols-2 gap-3" aria-label="Balance">
					<div class="material-clay rounded-control p-3">
						<dt class="text-muted-foreground text-meta">You owe</dt>
						<dd class="h5 tabular-nums" data-testid="supplier-outstanding">
							{formatMoney(s.outstanding_paise)}
						</dd>
					</div>
					<div class="material-clay rounded-control p-3">
						<dt class="text-muted-foreground text-meta">Credit to apply</dt>
						<dd class="h5 tabular-nums">{formatMoney(s.on_account_paise)}</dd>
					</div>
				</dl>
			{/if}

			{#if mayReadMoney}
				<!-- what this supplier holds on account, one row per credit; nothing while there is none -->
				<LazyComponent
					load={loadCreditToApply}
					props={{
						side: 'supplier' as const,
						party: { id: s.id, name: s.name },
						overdue,
						canApply: mayPay
					}}
				/>
			{/if}

			{#if s.missing_fields.length > 0}
				<!-- what an import left out (a licence its kind needs), fetched only when a gap is there -->
				<LazyComponent
					load={loadMissingFieldsTray}
					props={{ kind: 'supplier', gaps: s.missing_fields }}
				/>
			{/if}
			<DescriptionList items={facts(s)} />

			{#if mayReadMoney}
				<section class="stack stack-tight" aria-label="Ledger">
					<h3 class="h6">Ledger</h3>
					<PagedList
						list={ledger}
						noun="ledger entries"
						empty={{
							title: 'Nothing yet',
							description: 'Bills, payments and returns with this supplier appear here.'
						}}
						rowKey={(e) => `${e.kind}-${e.document_id}`}
					>
						{#snippet row(e)}
							<div class="flex items-baseline justify-between gap-3 py-2 text-sm">
								<span class="min-w-0 truncate">{LEDGER_LABEL[e.kind] ?? e.kind} {e.number}</span>
								<span class="text-muted-foreground text-meta shrink-0">{formatDate(e.date)}</span>
								<span class="shrink-0 tabular-nums">
									{e.debit_paise > 0
										? `-${formatMoney(e.debit_paise)}`
										: formatMoney(e.credit_paise)}
								</span>
							</div>
						{/snippet}
					</PagedList>
				</section>
			{/if}
		</DetailPane>

		{#snippet supplierFooter()}
			{#if mayManage}
				<Button
					variant="ghost"
					loading={setActive.isPending}
					onclick={() => setActive.mutate({ id, active: !s.is_active })}
				>
					{s.is_active ? 'Make inactive' : 'Make active'}
				</Button>
			{/if}
			<span class="flex gap-2">
				{#if mayManage}<Button variant="secondary" onclick={() => edit.show()}>Change</Button>{/if}
				{#if mayPay && s.is_active}<Button onclick={() => pay.show()}>Pay supplier</Button>{/if}
			</span>
		{/snippet}

		<LazyComponent
			load={() => import('./SupplierFormSheet.svelte')}
			when={edit.open}
			onerror={() => (edit.open = false)}
			props={{ open: edit.open, onOpenChange: edit.onOpenChange, supplier: s }}
		/>
		<LazyComponent
			load={() => import('./PaymentFormSheet.svelte')}
			when={pay.open}
			onerror={() => (pay.open = false)}
			props={{ open: pay.open, onOpenChange: pay.onOpenChange, supplierId: s.id }}
		/>
	{/snippet}
</QueryState>
