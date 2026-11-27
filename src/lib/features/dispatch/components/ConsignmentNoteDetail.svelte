<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import {
		Badge,
		Button,
		Card,
		ConfirmDialog,
		DescriptionList,
		Timeline,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState, ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { BackLink, IdChip } from '#lib/components/data/index.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { Check, Truck } from '#lib/icons/index.ts';
	import {
		consignmentNoteQuery,
		markDeliveredMutation,
		markDispatchedMutation,
		markFailedMutation,
		markInTransitMutation
	} from '../queries';
	import { markDispatchedSchema, type ConsignmentNote } from '../schemas';
	import {
		consignmentStatus,
		formatWeight,
		nextTransitions,
		stampLines,
		transitionLabel,
		type TransitionKind
	} from '../view-models';

	/**
	 * ConsignmentNoteDetail: one note, where it is, and the steps it may take next. Which steps are OFFERED comes from
	 * Go's transition table (view-model) and `dispatch.consignment_notes.manage`; Go decides each one (409 when the
	 * note has already moved, with the order's own refusal for a dispatch).
	 */
	type Props = { id: string };
	let { id }: Props = $props();

	const query = consignmentNoteQuery(() => id);
	const mayManage = $derived(session.canAny(...ACTION.dispatchManage));

	const dispatched = markDispatchedMutation();
	const inTransit = markInTransitMutation();
	const delivered = markDeliveredMutation();
	const failed = markFailedMutation();

	const docketDialog = createDialogState();
	const failDialog = createDialogState();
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

	function detailItems(note: ConsignmentNote): DescriptionItem[] {
		const items: DescriptionItem[] = [
			{ label: 'Carrier', value: note.carrier_name },
			{ label: 'Docket number', value: note.docket_number ?? '—', mono: true },
			{ label: 'Boxes', value: String(note.box_count) },
			{ label: 'Weight', value: formatWeight(note.weight_grams) }
		];
		if (note.expected_delivery_at)
			items.push({ label: 'Expected delivery', value: formatDateTime(note.expected_delivery_at) });
		if (note.failure_reason)
			items.push({ label: 'Failure reason', value: note.failure_reason, span: 2, multiline: true });
		return items;
	}
</script>

<div class="stack stack-relaxed">
	<PageHeader title={$_('pages.consignmentNote.title')}>
		{#snippet leading()}
			<BackLink href={resolve('/(app)/dispatch')} label="Back to dispatch" />
		{/snippet}
		{#snippet meta()}
			{#if query.data}
				{@const s = consignmentStatus(query.data.status)}
				<Badge variant={s.variant} size="sm">{s.label}</Badge>
			{/if}
		{/snippet}
	</PageHeader>

	<QueryState
		{query}
		noun="consignment note"
		notFound="This consignment note doesn't exist or you don't have access."
	>
		{#snippet children(note)}
			<header class="cluster">
				<IdChip value={note.id} label="consignment note ID" />
				<a
					class="link"
					href={resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
						kind: 'orders',
						id: note.order_id
					})}>Open order</a
				>
			</header>

			<Card.Root>
				<Card.Header><Card.Title>Shipment</Card.Title></Card.Header>
				<Card.Content><DescriptionList items={detailItems(note)} /></Card.Content>
			</Card.Root>

			<Card.Root>
				<Card.Header><Card.Title>Progress</Card.Title></Card.Header>
				<Card.Content>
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
				</Card.Content>
			</Card.Root>

			{@const steps = nextTransitions(note.status)}
			{#if mayManage && steps.length > 0}
				<Card.Root>
					<Card.Header>
						<Card.Title>Next step</Card.Title>
						<Card.Description>Each step is recorded against this note.</Card.Description>
					</Card.Header>
					<Card.Content>
						<div class="cluster">
							{#each steps as step (step)}
								<Button
									variant={step === 'failed'
										? 'destructive'
										: step === 'delivered'
											? 'primary'
											: 'secondary'}
									onclick={OPEN_DIALOG[step]}
								>
									{transitionLabel(step)}
								</Button>
							{/each}
						</div>
					</Card.Content>
				</Card.Root>
			{/if}
		{/snippet}
	</QueryState>
</div>

<FormDialog
	bind:open={docketDialog.open}
	onOpenChange={docketDialog.onOpenChange}
	title="Mark dispatched"
	description="Enter the carrier's docket number. The order's stock leaves the warehouse in the same step."
	submitLabel="Mark dispatched"
	schema={markDispatchedSchema}
	initial={() => ({ docket_number: '' })}
	onSubmit={async (values) => {
		await dispatched.mutateAsync({ id, docket: values.docket_number });
	}}
	formId="consignment-dispatch-form"
	errorLines={{
		403: "You don't have permission to dispatch this note.",
		404: "This consignment note isn't in your view any more."
	}}
>
	{#snippet fields(form)}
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
	description="The consignee has received the goods. The order is completed."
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
