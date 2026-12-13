<script lang="ts">
	/**
	 * One consignment note, in the detail pane: where it is (its status and timeline), what it carries, and the order
	 * it ships. The footer carries the note's ONE next step, with failing at its start. Which steps are OFFERED comes
	 * from Go's transition table (view-model) and `dispatch.consignment_notes.manage`; Go decides each one (409 when the
	 * note has already moved). A dispatch is a saga (X4E-4): the note reads Dispatching until Go settles it, a refused
	 * dispatch shows its reason in a tray and may be sent again, and a stalled one offers Try again with its own docket.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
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
	import { describeError } from '#lib/api/errors.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';
	import { Check, Truck } from '#lib/icons/index.ts';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { _ } from 'svelte-i18n';
	import {
		consignmentNoteQuery,
		markDeliveredMutation,
		markDispatchedMutation,
		markFailedMutation,
		markInTransitMutation
	} from '../queries';
	import { markDispatchedSchema, type ConsignmentNote } from '../schemas';
	import {
		canRetryDispatch,
		consignmentStatus,
		dispatchFailure,
		formatWeight,
		noteActions,
		noteTitle,
		stampLines,
		transitionLabel,
		type TransitionKind
	} from '../view-models';

	let { id }: { id: string } = $props();

	const query = consignmentNoteQuery(() => id);
	const mayManage = $derived(session.canAny(...ACTION.dispatchManage));

	const dispatched = markDispatchedMutation();
	const inTransit = markInTransitMutation();
	const delivered = markDeliveredMutation();
	const failed = markFailedMutation();

	const docketDialog = createDialogState();
	const failDialog = createDialogState();

	// Try again: the same press, the docket the note holds (no dialog). The mutation answers its failure inline, so the
	// tray below says it while no dialog is open.
	async function tryAgain(note: ConsignmentNote) {
		if (!note.docket_number) return;
		try {
			await dispatched.mutateAsync({ id, docket: note.docket_number });
		} catch {
			/* said in the tray */
		}
	}
	const transitDialog = createDialogState();
	const deliveredDialog = createDialogState();
	// the component outlives each surface: detach an observer when its dialog opens or closes
	useResetOnChange(() => docketDialog.open, dispatched);
	useResetOnChange(() => failDialog.open, failed);

	const OPEN_DIALOG: Record<TransitionKind, () => void> = {
		dispatch: () => docketDialog.show(),
		in_transit: () => transitDialog.show(),
		delivered: () => deliveredDialog.show(),
		failed: () => failDialog.show()
	};

	// a failure is reported by the global mutation handler (a toast); the dialog just stays open
	async function confirmTransit() {
		try {
			await inTransit.mutateAsync(id);
			transitDialog.onOpenChange(false);
		} catch {
			/* reported */
		}
	}
	async function confirmDelivered() {
		try {
			await delivered.mutateAsync(id);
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
				: [])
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
		<DetailPane
			testId="consignment-note-detail"
			footer={mayManage && (steps.main || steps.fail || retry) ? noteFooter : undefined}
		>
			{#snippet title()}{noteTitle(note)}{/snippet}
			{#snippet meta()}<p>
					{$_('pages.consignmentNote.title')} · {formatDate(note.created_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			{#if dispatched.error && !docketDialog.open}
				<Alert variant="tray" tone="danger" data-testid="dispatch-error">
					{describeError(dispatched.error, {
						fallback: 'The dispatch could not be sent. Try again.'
					})}
				</Alert>
			{/if}
			{#if failure}
				<Alert variant="tray" tone="danger" data-testid="dispatch-failure">
					{codeCopy(failure.code) ?? 'The dispatch could not be completed.'} ({formatDateTime(
						failure.at
					)})
				</Alert>
			{:else if note.status === 'dispatching'}
				<Alert
					variant="tray"
					tone={note.stalled ? 'warning' : 'info'}
					data-testid="dispatch-progress"
				>
					{#if !note.stalled}
						The stock leaves once the dispatch is confirmed.
					{:else if mayManage && retry}
						Still working. Press Try again to send the dispatch again.
					{:else}
						Still working. This is taking longer than usual.
					{/if}
				</Alert>
			{/if}

			<DescriptionList items={facts(note)} />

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
			{#if retry}
				<Button loading={dispatched.isPending} onclick={() => tryAgain(note)}>Try again</Button>
			{/if}
			{#if steps.fail}
				<Button variant="ghost" onclick={OPEN_DIALOG.failed}>{transitionLabel('failed')}</Button>
			{/if}
			{#if steps.main || steps.others.length > 0}
				<span class="flex gap-2">
					{#each steps.others as step (step)}
						<Button variant="secondary" onclick={OPEN_DIALOG[step]}>{transitionLabel(step)}</Button>
					{/each}
					{#if steps.main}
						<Button onclick={OPEN_DIALOG[steps.main]}>{transitionLabel(steps.main)}</Button>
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
		await dispatched.mutateAsync({ id, docket: values.docket_number });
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
		await failed.mutateAsync({ id, reason });
	}}
/>
