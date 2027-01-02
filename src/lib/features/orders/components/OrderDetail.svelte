<script lang="ts">
	/**
	 * One order, in the detail pane: its journey (stones), what the customer owes and has paid, the invoice and credit
	 * notes, the lines, and the records it links to. The footer carries the order's ONE next action; cancel sits at its
	 * start. What the caller may do comes from their permissions; what the order may do comes from its state, and Go has
	 * the last word (a stale screen is a 409 the dialog reads).
	 */
	import { resolve } from '$app/paths';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		loadCreditApplications,
		loadRecordReceiptSheet,
		loadRecordRefundSheet,
		retryReceiptMutation
	} from '#lib/features/credit/index.ts';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import {
		Alert,
		Badge,
		Button,
		ConfirmDialog,
		DescriptionList,
		Skeleton,
		Stepper
	} from '#lib/components/ui/index.ts';
	import {
		ApiError,
		ConflictError,
		describeError,
		MissingFieldError,
		type CreditHold
	} from '#lib/api/api-errors.ts';
	import MissingFieldNote from '#lib/components/feedback/MissingFieldNote.svelte';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import {
		completeOrderMutation,
		confirmOrderMutation,
		creditNotesQuery,
		generateInvoiceMutation,
		invoiceQuery,
		orderQuery,
		paymentsQuery,
		pickingListQuery,
		retryOrderCancellationMutation,
		retryStockReleaseMutation,
		writeOffsQuery
	} from '../queries';
	import { invoiceCredit } from '#lib/utils/invoice-credit.ts';
	import { orderWait, orderWaitStalled, orderWaitText } from '../order-money';
	import type { OrderDto } from '../schemas';
	import {
		amountDue,
		CREDIT_NOTE_COLUMNS,
		creditNoteFooter,
		creditNoteRows,
		LINE_TABLE_COLUMNS,
		lineTableFooter,
		lineTableRows,
		ORDER_STATE_LABEL,
		orderActions,
		orderStateVariant,
		orderPaid,
		PICKING_COLUMNS,
		pickingRows,
		placeOfSupplyText,
		TAX_SUMMARY_COLUMNS,
		taxSummaryRows,
		recordTitle
	} from '../view-models';
	import {
		advanceDue,
		advanceShortfall,
		advanceTray,
		dispatchGateTray,
		nextOrderAction,
		orderStones,
		type OrderAction,
		type OrderActionKey
	} from '../order-advance';
	import { creditOverrideText, MAX_CREDIT_OVERRIDE_REASON, creditReasonLine } from '../credit-copy';
	import { stockTray } from '../order-stock-tray.ts';
	import AdvanceTray from './AdvanceTray.svelte';
	import StockTray from './StockTray.svelte';
	import CreditHoldTray from './CreditHoldTray.svelte';
	import CreditNoteSheet from './CreditNoteSheet.svelte';
	import DispatchGateTray from './DispatchGateTray.svelte';
	import OrderMoney from './OrderMoney.svelte';
	import OrderSettlement from './OrderSettlement.svelte';
	import CreditNoteRestock from './CreditNoteRestock.svelte';
	import OrderWriteOffs from './OrderWriteOffs.svelte';
	import PackDialog from './PackDialog.svelte';
	import PickAnotherBatch from './PickAnotherBatch.svelte';

	// the cancel dialog, fetched when first opened
	const loadCancelOrderDialog = () => import('./CancelOrderDialog.svelte');

	let { id }: { id: string } = $props();
	const uid = $props.id();
	const cancelBlockedId = `${uid}-cancel`;
	const nextBlockedId = `${uid}-next`;

	const detail = orderQuery(
		() => id,
		() => canSeeInvoice
	);
	const canManage = $derived(session.canAny(...ACTION.orderManage));
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	const canSeePayments = $derived(session.canAny(P.ordersPaymentsRead));
	const canSeeInvoice = $derived(session.canAny(P.ordersInvoicesRead));

	const orderState = $derived(detail.data?.state);
	// read only by a caller who may (Go: `orders.payments.read`), never a 403 behind a hidden section
	const payments = paymentsQuery(
		() => id,
		() => canSeePayments
	);
	const invoiced = $derived(orderState !== undefined && orderActions(orderState).creditNote);
	const invoice = invoiceQuery(
		() => id,
		() => invoiced && canSeeInvoice
	);
	const creditNotes = creditNotesQuery(
		() => id,
		() => invoiced && canSeeInvoice
	);
	const writeOffs = writeOffsQuery(
		() => id,
		() => invoiced && canSeeInvoice
	);
	// the shelf list matters between the reservation and the dispatch
	const canPick = $derived(canManage || session.canAny(P.inventoryStockRead));
	const picking = pickingListQuery(
		() => id,
		() => (orderState === 'confirmed' || orderState === 'packed') && canPick
	);
	// What is due is Go's receivable once invoiced (APR-I9); unknown to this caller, the screen says nothing and
	// pre-fills nothing.
	const due = $derived(detail.data ? amountDue(detail.data, invoiced, payments.data) : undefined);
	// an invoice that holds more than it bills: what can be paid back to the customer (Go's figure, never re-computed)
	const overpaid = $derived(invoiced ? invoiceCredit(detail.data?.receivable) : 0);
	const canWriteOff = $derived(
		session.canAny(P.ordersWriteOffsManage) &&
			offers(session.capabilities, 'POST /v1/orders/orders/{orderId}/write-offs')
	);

	// what the order waits for by event, and Try again for the step that has stalled (the step's own permission)
	const wait = $derived(detail.data ? orderWait(detail.data, canSeeInvoice) : null);
	// while the token is set against the invoice, or the invoice's balance opens, the figure is not final: no balance
	// receipt, no prefill and no write-off sum from it
	const dueNow = $derived(wait === 'applying' || wait === 'receivable' ? undefined : due);
	const stalled = $derived(detail.data && wait ? orderWaitStalled(detail.data, wait) : false);
	const againToken = retryReceiptMutation();
	const againStock = retryStockReleaseMutation();
	const againSettle = retryOrderCancellationMutation();
	const submitToken = createRowSubmit(againToken, () => detail.data);
	const submitStock = createRowSubmit(againStock, () => detail.data);
	const submitSettle = createRowSubmit(againSettle, () => detail.data);
	const retry = $derived.by(() => {
		const o = detail.data;
		if (!o || !wait) return undefined;
		if ((wait === 'token' || wait === 'applying') && o.token?.receipt_id && canRecord)
			return { mutation: againToken, send: submitToken, req: { id: o.token.receipt_id } };
		if (wait === 'stock' && canManage)
			return { mutation: againStock, send: submitStock, req: { id: o.id } };
		if (wait === 'settlement' && canManage)
			return { mutation: againSettle, send: submitSettle, req: { id: o.id } };
		return undefined;
	});
	async function tryAgain() {
		const step = retry;
		if (!step) return;
		try {
			await step.send(step.req);
		} catch {
			/* said in the tray */
		}
	}

	const confirm = confirmOrderMutation();
	const complete = completeOrderMutation();
	const makeInvoice = generateInvoiceMutation();
	const submitConfirm = createRowSubmit(confirm, () => detail.data);
	const submitInvoice = createRowSubmit(makeInvoice, () => detail.data);

	let dialog = $state<
		| 'advance'
		| 'balance'
		| 'refund'
		| 'pack'
		| 'credit'
		| 'cancel'
		| 'confirm-short'
		| 'invoice'
		| 'complete'
		| null
	>(null);
	const close = (o: boolean) => {
		if (!o) dialog = null;
	};

	// Go's 409 `credit_hold` on the confirm: the reasons and the position, shown as a tray with the override
	// The hold stays on screen while the person overrides it: a refused override (`credit_override_denied`) is said on
	// the reason field, under the tray, and the tray is gone only once the order is confirmed.
	let creditHold = $state<CreditHold | undefined>();
	// the override is its own intent, for as long as the tray or the dialog asking for it is up
	const submitOverride = createCommandSubmit(
		confirm,
		() => `${dialog}|${creditHold !== undefined}`
	);
	$effect(() => {
		const e = confirm.error;
		if (e instanceof ConflictError && e.creditHold) creditHold = e.creditHold;
		else if (confirm.isSuccess) creditHold = undefined;
	});
	const overrideDenied = $derived(
		confirm.error instanceof ApiError && confirm.error.code === 'credit_override_denied'
			? confirm.error.message
			: undefined
	);
	const confirmFailure = $derived(
		confirm.error &&
			!(confirm.error instanceof ConflictError && confirm.error.creditHold) &&
			// the order is read again, and its advance tray says it
			!(confirm.error instanceof ApiError && confirm.error.code === 'advance_not_met') &&
			!overrideDenied
			? describeError(confirm.error)
			: undefined
	);
	// a licence refusal is put right on the customer's lead
	const licenceRefused = $derived(
		confirm.error instanceof ApiError &&
			(confirm.error.code === 'licence_missing' || confirm.error.code === 'licence_expired')
	);
	const canOverride = $derived(session.canAny(P.ordersCreditOverride));

	function act(key: OrderActionKey) {
		if (key === 'advance') dialog = 'advance';
		else if (key === 'pack') dialog = 'pack';
		else if (key === 'confirm') void submitConfirm({ id }).catch(() => {});
		else dialog = key;
	}
	/** The advance is still owed where Go takes a confirm: the override may waive it. */
	const advanceShort = (o: OrderDto) =>
		(o.state === 'quotation_approved' || o.state === 'token_paid') &&
		advanceDue(o) &&
		!o.advance?.met;
	const busy = $derived(confirm.isPending || complete.isPending || makeInvoice.isPending);

	function facts(o: OrderDto) {
		return [
			{ label: 'Placed', value: formatDateTime(o.created_at) },
			{ label: 'Confirmed', value: o.confirmed_at ? formatDateTime(o.confirmed_at) : null },
			{ label: 'Packed', value: o.packed_at ? formatDateTime(o.packed_at) : null },
			{ label: 'Invoiced', value: o.invoiced_at ? formatDateTime(o.invoiced_at) : null },
			{ label: 'Dispatched', value: o.dispatched_at ? formatDateTime(o.dispatched_at) : null },
			{ label: 'Delivered', value: o.delivered_at ? formatDateTime(o.delivered_at) : null },
			// what the order was confirmed under, and who let it past a credit hold (and why)
			{
				label: 'Credit terms',
				value: o.credit_terms_days === undefined ? null : `${o.credit_terms_days} days`
			},
			{ label: 'Place of supply', value: placeOfSupplyText(o) },
			{
				label: 'Credit override',
				value: o.credit_override
					? creditOverrideText(o.credit_override, formatDateTime(o.credit_override.at))
					: null,
				span: 2 as const,
				multiline: true
			},
			...(o.cancelled_at
				? [
						{ label: 'Cancelled', value: formatDateTime(o.cancelled_at) },
						{ label: 'Why', value: o.cancellation_reason, span: 2 as const, multiline: true }
					]
				: [])
		].filter((f) => f.value);
	}

	function related(o: OrderDto) {
		return [
			...(session.canAny(P.crmLeadsRead)
				? [
						{
							href: resolve('/(app)/leads/[id=uuid]', { id: o.customer_lead_id }),
							label: o.customer_name,
							app: 'leads' as const
						}
					]
				: []),
			...(session.canAny(P.ordersQuotationsRead)
				? [
						{
							href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
								kind: 'quotations',
								id: o.approved_quotation_id
							}),
							label: 'Approved quotation',
							app: 'orders' as const
						}
					]
				: []),
			...(o.consignment_note_id
				? [
						{
							// the Dispatch app owns the note: it opens beside the list of every note
							href: resolve('/(app)/dispatch/[view=dispatchview]/[[id=uuid]]', {
								view: 'all',
								id: o.consignment_note_id
							}),
							label: 'Consignment note',
							app: 'dispatch' as const
						}
					]
				: [])
		];
	}
</script>

{#snippet rows()}
	<Skeleton class="h-10 w-full rounded-md" />
{/snippet}

<QueryState query={detail} noun="order" notFound="This order is no longer available to you.">
	{#snippet children(order)}
		{@const next = nextOrderAction(order)}
		{@const advance = advanceTray(order)}
		{@const gate = dispatchGateTray(order)}
		{@const stock = stockTray(order)}
		{@const stones = orderStones(order)}
		{@const more = orderActions(order.state)}
		<DetailPane
			testId="order-detail"
			footer={(canManage || canRecord) && (next || more.cancel) ? orderFooter : undefined}
		>
			{#snippet title()}<span data-testid="order-title">{recordTitle(order)}</span>{/snippet}
			{#snippet meta()}<p>{order.number_display} · {formatDate(order.created_at)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={orderStateVariant(order.state)}>{ORDER_STATE_LABEL[order.state]}</Badge>
			{/snippet}

			<Stepper.Root variant="stones" ariaLabel="Order journey">
				{#each stones as stone, i (stone.key)}
					<Stepper.Step
						index={i + 1}
						label={stone.label}
						state={stone.state}
						last={i === stones.length - 1}
					/>
				{/each}
			</Stepper.Root>

			{#if wait}
				<SettlingTray
					testId="order"
					moving
					{stalled}
					canRetry={retry !== undefined}
					waiting={orderWaitText(wait)}
					error={retry?.mutation.error}
					errorFallback="It could not be sent again. Try again."
				/>
				{#if stalled && retry}
					<div>
						<Button
							size="sm"
							variant="secondary"
							loading={retry.mutation.isPending}
							onclick={tryAgain}
						>
							Try again
						</Button>
					</div>
				{/if}
			{/if}

			<OrderSettlement {order} />

			{#if advance}
				<AdvanceTray
					vm={advance}
					receiptId={order.state === 'token_paid' && advanceShort(order) && canSeePayments
						? order.token?.receipt_id
						: undefined}
				/>
			{/if}
			{#if stock}
				<StockTray vm={stock} orderId={order.id} canRetry={canManage} />
			{/if}
			{#if gate}
				<DispatchGateTray line={gate} />
			{/if}

			{#if creditHold}
				<CreditHoldTray
					hold={creditHold}
					{canOverride}
					busy={confirm.isPending}
					error={overrideDenied}
					onOverride={(reason) =>
						void submitOverride({ id, override_reason: reason }).catch(() => {})}
				/>
			{:else if confirmFailure}
				<Alert variant="destructive" data-testid="confirm-failure">
					{confirmFailure}
					{#if licenceRefused && session.canAny(P.crmLeadsRead)}
						<Button
							variant="link"
							size="sm"
							href={resolve('/(app)/leads/[id=uuid]', { id: order.customer_lead_id })}
						>
							Open the customer's licences
						</Button>
					{/if}
				</Alert>
			{/if}
			<!-- the invoice is refused while a record it needs misses a field (the company's GSTIN or state, the customer's
			     state, a batch's MRP): the note names the record; any other refusal is said here too -->
			{#if makeInvoice.error instanceof MissingFieldError}
				<Alert variant="tray" tone="warning" role="note" data-testid="invoice-failure">
					<MissingFieldNote
						missing={makeInvoice.error.missing}
						caps={session.capabilities}
						inTenantContext={session.inTenantContext}
					/>
				</Alert>
			{:else if makeInvoice.error}
				<Alert variant="destructive" data-testid="invoice-failure">
					{describeError(makeInvoice.error)}
					{#if canManage}
						<PickAnotherBatch orderId={order.id} error={makeInvoice.error} />
					{/if}
				</Alert>
			{/if}
			{#if order.credit_warnings?.length}
				<Alert variant="tray" tone="warning" data-testid="credit-warning">
					Confirmed with a credit warning: {creditReasonLine(order.credit_warnings)}.
				</Alert>
			{/if}

			<DescriptionList items={facts(order)} />
			<LinesTable
				heading="Lines of this order"
				hideHeading
				testId="line-items"
				columns={LINE_TABLE_COLUMNS}
				rows={lineTableRows(order.items)}
				footer={lineTableFooter(order)}
			/>

			{#if (order.state === 'confirmed' || order.state === 'packed') && picking.data?.length}
				<section class="stack stack-tight" aria-label="Picking list" data-testid="picking-list">
					<h3 class="h6">Picking list</h3>
					<LinesTable
						heading="Picking list"
						hideHeading
						columns={PICKING_COLUMNS}
						rows={pickingRows(picking.data)}
					/>
				</section>
			{/if}

			{#if canSeePayments}
				<OrderMoney
					{order}
					{payments}
					paid={orderPaid(order, invoiced, payments.data)}
					{due}
					waiting={wait === 'token' || wait === 'applying' || wait === 'receivable'}
					{overpaid}
					canReceiveBalance={more.balance &&
						Boolean(order.invoice_id) &&
						dueNow !== undefined &&
						dueNow > 0}
					{canRecord}
					onRefund={() => (dialog = 'refund')}
					onReceiveBalance={() => (dialog = 'balance')}
				/>
			{/if}

			{#if invoiced && canSeeInvoice}
				<section class="stack stack-tight" aria-label="Invoice" data-testid="order-invoice">
					<div class="flex items-center gap-2">
						<h3 class="h6 flex-1">Invoice</h3>
						{#if canManage && more.creditNote}
							<Button size="sm" variant="secondary" onclick={() => (dialog = 'credit')}>
								<Icon icon={Plus} size="xs" /> Credit note
							</Button>
						{/if}
					</div>
					<QueryState query={invoice} noun="invoice" skeleton={rows}>
						{#snippet children(inv)}
							{#if inv}
								<ListRow>
									{#snippet title()}{inv.number_display}{/snippet}
									{#snippet sub()}Issued {formatDate(inv.issued_at)}{/snippet}
									{#snippet amount()}{formatMoney(inv.grand_total_paise)}{/snippet}
								</ListRow>
								<LazyComponent
									load={loadDocumentActions}
									props={{
										source: { kind: 'invoice' as const, id: inv.id },
										title: 'Tax invoice',
										number: inv.number_display,
										recipientPhone: inv.buyer.phone_e164,
										canShare: true
									}}
								/>
								<!-- the GSTR-1 HSN summary, as Go stored it with the invoice: one row per HSN and rate -->
								<LinesTable
									heading="Tax by HSN"
									testId="invoice-tax-lines"
									columns={TAX_SUMMARY_COLUMNS}
									rows={taxSummaryRows(inv.tax_lines)}
								/>
							{:else}
								<p class="text-muted-foreground text-sm">Not issued yet.</p>
							{/if}
						{/snippet}
					</QueryState>
					<QueryState query={creditNotes} noun="credit notes" skeleton={rows}>
						{#snippet children(notes)}
							{#each notes as note (note.id)}
								<ListRow>
									{#snippet title()}Credit note {note.number_display}{/snippet}
									{#snippet sub()}{note.reason}{/snippet}
									{#snippet amount()}{formatMoney(note.amount_paise)}{/snippet}
								</ListRow>
								<CreditNoteRestock {note} />
								<LazyComponent
									load={loadDocumentActions}
									props={{
										source: { kind: 'credit-note' as const, id: note.id },
										title: 'Credit note',
										number: note.number_display,
										recipientPhone: invoice.data?.buyer.phone_e164,
										canShare: true
									}}
								/>
								<!-- the note by line and head, as Go worked it out on the invoice's place of supply -->
								<LinesTable
									heading="Lines of credit note {note.number_display}"
									hideHeading
									testId="credit-note-lines"
									columns={CREDIT_NOTE_COLUMNS}
									rows={creditNoteRows(note, invoice.data?.items ?? [])}
									footer={creditNoteFooter(note)}
								/>
							{/each}
						{/snippet}
					</QueryState>
					{#if canSeePayments && order.invoice_id}
						<LazyComponent
							load={loadCreditApplications}
							props={{
								side: 'customer' as const,
								filter: { target_id: order.invoice_id },
								heading: 'Paid by',
								emptyText: 'No receipt or credit is set against this invoice yet.',
								canUndo: canRecord
							}}
						/>
					{/if}
					<OrderWriteOffs
						orderId={order.id}
						query={writeOffs}
						due={dueNow}
						canWriteOff={canWriteOff && more.creditNote}
					/>
				</section>
			{/if}

			<LinkedRecords label="Related records" items={related(order)} />
		</DetailPane>

		{#snippet blocked(action: OrderAction)}
			<span id={nextBlockedId} class="caption text-muted-foreground" data-testid="next-blocked">
				{action.disabledReason}
			</span>
			<Button disabled aria-describedby={nextBlockedId}>{action.label}</Button>
		{/snippet}

		{#snippet orderFooter()}
			{#if canManage && more.cancel}
				{#if more.cancelBlocked}
					<span class="flex min-w-0 items-center gap-2">
						<Button variant="ghost" disabled aria-describedby={cancelBlockedId}>
							Cancel order
						</Button>
						<span
							id={cancelBlockedId}
							class="caption text-muted-foreground"
							data-testid="cancel-blocked"
						>
							{codeCopy('order_dispatch_in_progress')}
						</span>
					</span>
				{:else}
					<Button variant="ghost" onclick={() => (dialog = 'cancel')}>Cancel order</Button>
				{/if}
			{/if}
			{#if canManage && canOverride && advanceShort(order) && !order.stock_release && wait !== 'token'}
				<Button variant="secondary" onclick={() => (dialog = 'confirm-short')}>
					Confirm without advance
				</Button>
			{/if}
			{#if next && (next.key === 'advance' ? canRecord : canManage)}
				{#if next.key === 'advance' && wait === 'token'}
					<!-- an advance is being taken: a second one would be a second receipt -->
					<span class="caption text-muted-foreground" data-testid="token-waiting">
						{orderWaitText(wait)}
					</span>
				{:else if next.key === 'confirm' && order.stock_release}
					<!-- the order went back to quotation and its stock is still being released: Go would refuse the confirm -->
					<span class="caption text-muted-foreground" data-testid="confirm-blocked">
						Stock is still being released
					</span>
					<Button disabled>{next.label}</Button>
				{:else if next.disabledReason}
					{@render blocked(next)}
				{:else}
					<Button loading={busy} onclick={() => act(next.key)}>{next.label}</Button>
				{/if}
			{/if}
		{/snippet}

		<LazyComponent
			load={loadRecordReceiptSheet}
			when={dialog === 'advance' || dialog === 'balance'}
			onerror={() => (dialog = null)}
			props={{
				open: dialog === 'advance' || dialog === 'balance',
				onOpenChange: close,
				customer: { lead_id: order.customer_lead_id, name: order.customer_name },
				...(dialog === 'advance'
					? {
							earmarkOrderId: order.id,
							prefill: { amountPaise: advanceShortfall(order) }
						}
					: {
							prefill: {
								amountPaise: dueNow,
								target: order.invoice_id
									? { kind: 'invoice' as const, id: order.invoice_id }
									: undefined,
								orderId: order.id
							}
						})
			}}
		/>
		<LazyComponent
			load={loadRecordRefundSheet}
			when={dialog === 'refund'}
			onerror={() => (dialog = null)}
			props={{
				open: dialog === 'refund',
				onOpenChange: close,
				from: { kind: 'order' as const, id: order.id },
				customerName: order.customer_name,
				maxPaise: overpaid
			}}
		/>
		<ReasonConfirmDialog
			open={dialog === 'confirm-short'}
			onOpenChange={close}
			title="Confirm without advance"
			description="The order is confirmed before its advance is received."
			variant="default"
			confirmLabel="Confirm order"
			reasonLabel="Why confirm anyway?"
			reasonMaxLength={MAX_CREDIT_OVERRIDE_REASON}
			messages={{
				failed: 'The order was not confirmed. Try again.',
				forbidden: 'You are not allowed to confirm without the advance.',
				notFound: 'This order is no longer available to you.'
			}}
			onConfirm={async (reason) => {
				await submitOverride({ id, override_reason: reason });
			}}
		/>
		<ConfirmDialog
			open={dialog === 'invoice' || dialog === 'complete'}
			onOpenChange={close}
			title={dialog === 'complete' ? 'Complete this order?' : 'Generate the invoice?'}
			description={dialog === 'complete'
				? 'The order is closed. This cannot be undone.'
				: 'The invoice takes its number now. This cannot be undone.'}
			confirmLabel={dialog === 'complete' ? 'Complete order' : 'Generate invoice'}
			variant="warning"
			onConfirm={() => {
				if (dialog === 'complete') complete.mutate({ id });
				else void submitInvoice({ id }).catch(() => {});
				dialog = null;
			}}
		/>
		<PackDialog orderId={order.id} open={dialog === 'pack'} onOpenChange={close} />
		<CreditNoteSheet
			orderId={order.id}
			{invoice}
			notes={creditNotes}
			open={dialog === 'credit'}
			onOpenChange={close}
		/>
		<LazyComponent
			load={loadCancelOrderDialog}
			when={dialog === 'cancel'}
			onerror={() => (dialog = null)}
			props={{
				order,
				open: dialog === 'cancel',
				onOpenChange: close
			}}
		/>
	{/snippet}
</QueryState>
