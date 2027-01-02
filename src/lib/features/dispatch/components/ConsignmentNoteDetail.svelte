<script lang="ts">
	/**
	 * One consignment note, in the detail pane: where it is (its status and timeline), what it carries, and the order
	 * it ships. The footer carries the note's ONE next step, with failing at its start. Which steps are OFFERED comes
	 * from Go's transition table (view-model) and `dispatch.consignment_notes.manage`; Go decides each one (409 when the
	 * note has already moved). A failed delivery offers the same invoice sent again, or the goods taken back by a
	 * credit note. A dispatch is a saga (X4E-4): the note reads Dispatching until Go settles it, a refused
	 * dispatch shows its reason in a tray and may be sent again, and a stalled one offers Try again with its own docket.
	 * Once it has left, its carrier and docket can be corrected and a wrongly marked status taken back, with a reason.
	 */
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import {
		creditNotesQuery,
		invoiceQuery,
		loadCreditNoteSheet,
		orderQuery
	} from '#lib/features/orders/index.ts';
	import {
		Alert,
		Badge,
		Button,
		ConfirmDialog,
		DescriptionList,
		Timeline,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState, ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { Check, Truck } from '#lib/icons/index.ts';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { _ } from 'svelte-i18n';
	import { ApiError } from '#lib/api/api-errors.ts';
	import {
		amendShipmentMutation,
		consignmentNoteQuery,
		correctStatusMutation,
		markDeliveredMutation,
		markDispatchedMutation,
		markFailedMutation,
		markInTransitMutation,
		redispatchMutation
	} from '../queries';
	import EwayBillSheet from './EwayBillSheet.svelte';
	import { amendShipmentSchema, markDispatchedSchema, type ConsignmentNote } from '../schemas';
	import {
		canRetryDispatch,
		consignmentStatus,
		dispatchBlockedByEway,
		ewayTray,
		takesEwayBill,
		dispatchFailure,
		formatWeight,
		noteActions,
		noteTitle,
		repackLine,
		stampLines,
		transitionLabel,
		withdrawnTray,
		type TransitionKind
	} from '../view-models';

	let { id }: { id: string } = $props();

	const query = consignmentNoteQuery(() => id);
	const mayManage = $derived(session.canAny(...ACTION.dispatchManage));
	// the packing slip waits for the order's invoice; a caller who cannot read orders is offered it, and Go refuses early
	const readsOrders = $derived(session.canAny(P.ordersOrdersRead));
	const order = orderQuery(() => (readsOrders ? (query.data?.order_id ?? '') : ''));

	const dispatched = markDispatchedMutation();
	const inTransit = markInTransitMutation();
	const delivered = markDeliveredMutation();
	const failed = markFailedMutation();
	const again = redispatchMutation();
	const amend = amendShipmentMutation();
	const correction = correctStatusMutation();

	const docketDialog = createDialogState();
	const failDialog = createDialogState();
	const ewayDialog = createDialogState();
	const againDialog = createDialogState();
	const creditDialog = createDialogState();
	const amendDialog = createDialogState();
	const correctDialog = createDialogState();

	// a failed delivery's goods come back by the order's own credit note: its invoice and notes, read when asked for
	const mayTakeBack = $derived(
		session.canAny(...ACTION.orderManage) && session.canAny(P.ordersInvoicesRead)
	);
	const creditOrderId = () => query.data?.order_id ?? '';
	const invoice = invoiceQuery(creditOrderId, () => creditDialog.open);
	const creditNotes = creditNotesQuery(creditOrderId, () => creditDialog.open);

	// Try again: the same press, the docket the note holds (no dialog). The mutation answers its failure inline, so the
	// tray below says it while no dialog is open.
	async function tryAgain(note: ConsignmentNote) {
		if (!note.docket_number) return;
		try {
			await submitTryAgain({ id, docket: note.docket_number });
		} catch {
			/* said in the tray */
		}
	}
	const transitDialog = createDialogState();
	const deliveredDialog = createDialogState();
	// the component outlives each surface: detach an observer when its dialog opens or closes
	useResetOnChange(() => docketDialog.open, dispatched);
	useResetOnChange(() => failDialog.open, failed);
	useResetOnChange(() => againDialog.open, again);
	useResetOnChange(() => amendDialog.open, amend);
	useResetOnChange(() => correctDialog.open, correction);

	const submitTryAgain = createRowSubmit(dispatched, () => query.data);
	const submitDocket = createCommandSubmit(dispatched, () => docketDialog.open);
	const submitInTransit = createRowSubmit(inTransit, () => query.data);
	const submitDelivered = createRowSubmit(delivered, () => query.data);
	const submitFailed = createCommandSubmit(failed, () => failDialog.open);
	const submitAgain = createCommandSubmit(again, () => againDialog.open);
	const submitAmend = createCommandSubmit(amend, () => amendDialog.open);
	const submitCorrection = createCommandSubmit(correction, () => correctDialog.open);

	// the status the correction takes back: what the screen shows, so Go refuses if it has moved meanwhile
	const correctable = (status: ConsignmentNote['status'] | undefined) =>
		status === 'in_transit' || status === 'delivered' || status === 'failed' ? status : null;

	const OPEN_DIALOG: Record<TransitionKind, () => void> = {
		dispatch: () => docketDialog.show(),
		in_transit: () => transitDialog.show(),
		delivered: () => deliveredDialog.show(),
		failed: () => failDialog.show()
	};

	// a failure is reported by the global mutation handler (a toast); the dialog just stays open
	async function confirmTransit() {
		try {
			await submitInTransit({ id });
			transitDialog.onOpenChange(false);
		} catch {
			/* reported */
		}
	}
	async function confirmDelivered() {
		try {
			await submitDelivered({ id });
			deliveredDialog.onOpenChange(false);
		} catch {
			/* reported */
		}
	}

	function facts(note: ConsignmentNote): DescriptionItem[] {
		return [
			{ label: 'Carrier', value: note.carrier_name },
			{ label: 'Docket number', value: note.docket_number ?? '—', mono: true },
			{ label: 'Boxes', value: String(note.box_count) },
			{ label: 'Weight', value: formatWeight(note.weight_grams) },
			...(note.invoice_number
				? [{ label: 'Invoice', value: note.invoice_number, mono: true }]
				: []),
			...(note.eway_value_paise === undefined
				? []
				: [{ label: 'Value for e-way bill', value: formatMoney(note.eway_value_paise) }]),
			...(note.eway_bill ? ewayFacts(note.eway_bill) : []),
			...(note.expected_delivery_at
				? [{ label: 'Expected delivery', value: formatDateTime(note.expected_delivery_at) }]
				: []),
			...(note.failure_reason
				? [
						{
							label: 'Failure reason',
							value: note.failure_reason,
							span: 2 as const,
							multiline: true
						}
					]
				: []),
			...(note.correction_reason
				? [
						{
							label: 'Correction reason',
							value: note.correction_reason,
							span: 2 as const,
							multiline: true
						}
					]
				: [])
		];
	}

	function ewayFacts(bill: NonNullable<ConsignmentNote['eway_bill']>): DescriptionItem[] {
		const transporter = [bill.transporter_name, bill.transporter_id].filter(Boolean).join(' · ');
		return [
			{ label: 'E-way bill', value: bill.number, mono: true },
			{ label: 'E-way bill date', value: formatDate(bill.date) },
			{ label: 'Valid until', value: formatDate(bill.valid_until) },
			...(bill.vehicle_number
				? [{ label: 'Vehicle', value: bill.vehicle_number, mono: true }]
				: []),
			...(transporter ? [{ label: 'Transporter', value: transporter }] : [])
		];
	}

	// the order this note ships, for a caller who may open it (Go: orders.orders.read, in the same orders scope)
	const related = (note: ConsignmentNote) =>
		session.canAny(P.ordersOrdersRead)
			? [
					{
						href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
							kind: 'orders',
							id: note.order_id
						}),
						label: note.order_number_display || 'The order it ships',
						app: 'orders' as const
					}
				]
			: [];
</script>

<QueryState
	{query}
	noun="consignment note"
	notFound="This consignment note doesn't exist or you don't have access."
>
	{#snippet children(note)}
		{@const status = consignmentStatus(note.status)}
		{@const steps = noteActions(note.status)}
		{@const failure = dispatchFailure(note)}
		{@const retry = canRetryDispatch(note)}
		{@const withdrawn = withdrawnTray(note)}
		{@const repack = repackLine(note)}
		{@const eway = ewayTray(note)}
		{@const slip = !withdrawn && (!readsOrders || Boolean(order.data?.invoice_id))}
		<!-- goods still out: an order cancelled since (its note failed with it) has nothing to send or take back -->
		{@const out = note.status === 'failed' && (!readsOrders || order.data?.state === 'dispatched')}
		<DetailPane
			testId="consignment-note-detail"
			footer={slip ||
			(mayManage && (steps.main || steps.fail || retry || out)) ||
			(mayTakeBack && out)
				? noteFooter
				: undefined}
		>
			{#snippet title()}{noteTitle(note)}{/snippet}
			{#snippet meta()}<p>
					{$_('pages.consignmentNote.title')} · {formatDate(note.created_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			<SettlingTray
				testId="dispatch"
				failure={failure
					? `${codeCopy(failure.code) ?? 'The dispatch could not be completed.'} (${formatDateTime(failure.at)})`
					: null}
				moving={note.status === 'dispatching'}
				stalled={note.stalled}
				canRetry={mayManage && retry}
				waiting="The stock leaves once the dispatch is confirmed."
				error={docketDialog.open ? null : dispatched.error}
				errorFallback="The dispatch could not be sent. Try again."
			/>

			{#if withdrawn}
				<Alert variant="tray" tone="info" data-testid="dispatch-withdrawn">{withdrawn}</Alert>
			{/if}

			{#if eway}
				<Alert variant="tray" tone={eway.tone} data-testid="dispatch-eway">{eway.line}</Alert>
			{/if}

			<DescriptionList items={facts(note)} />

			{#if mayManage && takesEwayBill(note)}
				<Button variant="secondary" class="self-start" onclick={() => ewayDialog.show()}>
					{note.eway_bill ? 'Change e-way bill' : 'Add e-way bill'}
				</Button>
			{/if}

			{#if mayManage && note.dispatched_at}
				<span class="flex flex-wrap gap-2">
					<Button variant="secondary" onclick={() => amendDialog.show()}>
						Amend carrier or docket
					</Button>
					{#if correctable(note.status)}
						<Button variant="ghost" onclick={() => correctDialog.show()}>Correct status</Button>
					{/if}
				</span>
			{/if}

			{#if repack}
				<p class="text-muted-foreground text-sm" data-testid="dispatch-repack">{repack}</p>
			{/if}

			<section class="stack stack-tight" aria-label="Progress">
				<h3 class="h6">Progress</h3>
				<Timeline.Root data-testid="consignment-timeline">
					{#each stampLines(note) as line (line.key)}
						<Timeline.Item
							icon={line.key === 'created' ? Check : Truck}
							iconAccent={line.key === 'failed' ? 'danger' : 'primary'}
							title={line.label}
							time={formatDateTime(line.at)}
							datetime={line.at}
						/>
					{/each}
				</Timeline.Root>
			</section>

			<LinkedRecords label="Related records" items={related(note)} />
		</DetailPane>

		{#snippet noteFooter()}
			{#if slip}
				<LazyComponent
					load={loadDocumentActions}
					props={{
						source: { kind: 'packing-slip' as const, id: note.id },
						title: 'Packing slip',
						number: note.order_number_display,
						canShare: true
					}}
				/>
			{/if}
			{#if mayTakeBack && out}
				<Button variant="secondary" onclick={() => creditDialog.show()}>Goods received back</Button>
			{/if}
			{#if mayManage && out}
				<Button disabled={dispatchBlockedByEway(note)} onclick={() => againDialog.show()}>
					Dispatch again
				</Button>
			{/if}
			{#if mayManage && retry}
				<Button loading={dispatched.isPending} onclick={() => tryAgain(note)}>Try again</Button>
			{/if}
			{#if mayManage && steps.fail}
				<Button variant="ghost" onclick={OPEN_DIALOG.failed}>{transitionLabel('failed')}</Button>
			{/if}
			{#if mayManage && (steps.main || steps.others.length > 0)}
				<span class="flex gap-2">
					{#each steps.others as step (step)}
						<Button variant="secondary" onclick={OPEN_DIALOG[step]}>{transitionLabel(step)}</Button>
					{/each}
					{#if steps.main}
						<Button
							disabled={steps.main === 'dispatch' && dispatchBlockedByEway(note)}
							onclick={OPEN_DIALOG[steps.main]}
						>
							{transitionLabel(steps.main)}
						</Button>
					{/if}
				</span>
			{/if}
		{/snippet}
	{/snippet}
</QueryState>

<FormDialog
	bind:open={docketDialog.open}
	onOpenChange={docketDialog.onOpenChange}
	title="Mark dispatched"
	description="Enter the carrier's docket number. The order's stock leaves the warehouse once the dispatch is confirmed."
	submitLabel="Mark dispatched"
	schema={markDispatchedSchema}
	initial={() => ({ docket_number: query.data?.docket_number ?? '' })}
	onSubmit={async (values) => {
		try {
			await submitDocket({ id, docket: values.docket_number });
		} catch (e) {
			// the order's invoice arrived after the screen was read: ask for the bill instead
			if (!(e instanceof ApiError) || e.code !== 'eway_bill_required') throw e;
			docketDialog.onOpenChange(false);
			ewayDialog.show();
		}
	}}
	says={saidByNote}
	formId="consignment-dispatch-form"
	errorLines={{
		403: "You don't have permission to dispatch this note.",
		404: "This consignment note isn't in your view any more."
	}}
>
	{#snippet fields(form)}
		<!-- Go dispatches nothing to a customer without an address or a PIN code: the refusal names the customer -->
		<MissingFieldNote
			error={dispatched.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<TextField
			label="Docket number"
			name="docket_number"
			bind:value={form.values.docket_number}
			error={form.errors.docket_number}
			maxlength={100}
			required
		/>
	{/snippet}
</FormDialog>

<FormDialog
	bind:open={againDialog.open}
	onOpenChange={againDialog.onOpenChange}
	title="Dispatch again"
	description="The same invoice goes out again. Enter the carrier's docket number."
	submitLabel="Dispatch again"
	schema={markDispatchedSchema}
	initial={() => ({ docket_number: '' })}
	onSubmit={async (values) => {
		await submitAgain({ id, docket: values.docket_number });
	}}
	says={saidByNote}
	formId="consignment-redispatch-form"
	errorLines={{
		403: "You don't have permission to dispatch this note.",
		404: "This consignment note isn't in your view any more.",
		409: 'This note cannot be sent again: it has moved on, or goods came back on a credit note.'
	}}
>
	{#snippet fields(form)}
		<MissingFieldNote
			error={again.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<TextField
			label="Docket number"
			name="docket_number"
			bind:value={form.values.docket_number}
			error={form.errors.docket_number}
			maxlength={100}
			required
		/>
	{/snippet}
</FormDialog>

{#if query.data}
	<LazyComponent
		load={loadCreditNoteSheet}
		when={creditDialog.open}
		onerror={() => creditDialog.onOpenChange(false)}
		props={{
			orderId: query.data.order_id,
			invoice,
			notes: creditNotes,
			open: creditDialog.open,
			onOpenChange: creditDialog.onOpenChange
		}}
	/>
{/if}

<EwayBillSheet
	{id}
	note={query.data}
	bind:open={ewayDialog.open}
	onOpenChange={ewayDialog.onOpenChange}
/>

<ConfirmDialog
	bind:open={transitDialog.open}
	onOpenChange={transitDialog.onOpenChange}
	title="Mark in transit"
	description="The carrier has picked this consignment up and it is on the road."
	confirmLabel="Mark in transit"
	loading={inTransit.isPending}
	onConfirm={confirmTransit}
/>

<ConfirmDialog
	bind:open={deliveredDialog.open}
	onOpenChange={deliveredDialog.onOpenChange}
	title="Mark delivered"
	description="The consignee has received the goods. The order moves to Delivered; completing it is a step in Orders."
	confirmLabel="Mark delivered"
	loading={delivered.isPending}
	onConfirm={confirmDelivered}
/>

<ReasonConfirmDialog
	bind:open={failDialog.open}
	onOpenChange={failDialog.onOpenChange}
	title="Mark failed"
	description="The carrier could not deliver. This ends the note; say why."
	variant="danger"
	confirmLabel="Mark failed"
	reasonLabel="Reason (required, audited)"
	reasonMaxLength={1000}
	messages={{
		failed: $_('reasonConfirm.markFailed.failed'),
		forbidden: $_('reasonConfirm.markFailed.forbidden'),
		notFound: $_('reasonConfirm.markFailed.notFound'),
		conflict: $_('reasonConfirm.markFailed.conflict')
	}}
	onConfirm={async (reason) => {
		await submitFailed({ id, reason });
	}}
/>

<FormDialog
	bind:open={amendDialog.open}
	onOpenChange={amendDialog.onOpenChange}
	title="Amend carrier or docket"
	description="The new details replace the old ones; the change and your reason stay on record."
	submitLabel="Save"
	schema={amendShipmentSchema}
	initial={() => ({
		carrier_name: query.data?.carrier_name ?? '',
		docket_number: query.data?.docket_number ?? '',
		reason: ''
	})}
	onSubmit={async (body) => {
		await submitAmend({ id, body });
	}}
	formId="consignment-amend-form"
	errorLines={{
		403: "You don't have permission to amend this note.",
		404: "This consignment note isn't in your view any more.",
		409: 'This note cannot be amended now. Reload it.'
	}}
>
	{#snippet fields(form)}
		<TextField
			label="Carrier"
			name="carrier_name"
			bind:value={form.values.carrier_name}
			error={form.errors.carrier_name}
			maxlength={200}
			required
		/>
		<TextField
			label="Docket number"
			name="docket_number"
			bind:value={form.values.docket_number}
			error={form.errors.docket_number}
			maxlength={100}
			required
		/>
		<TextField
			label="Reason (required, audited)"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			maxlength={1000}
			required
		/>
	{/snippet}
</FormDialog>

<ReasonConfirmDialog
	bind:open={correctDialog.open}
	onOpenChange={correctDialog.onOpenChange}
	title="Correct status"
	description="The status goes back one step, and the order with it. Both stay on record."
	confirmLabel="Correct"
	reasonLabel="Reason (required, audited)"
	reasonMaxLength={1000}
	messages={{
		failed: 'The status could not be corrected. Try again.',
		forbidden: "You don't have permission to correct this note.",
		notFound: "This consignment note isn't in your view any more.",
		conflict:
			'This status cannot be corrected: it has moved on, or goods came back on a credit note.'
	}}
	onConfirm={async (reason) => {
		const from_status = correctable(query.data?.status);
		if (from_status) await submitCorrection({ id, body: { from_status, reason } });
	}}
/>
