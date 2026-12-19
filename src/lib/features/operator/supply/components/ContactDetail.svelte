<script lang="ts">
	/**
	 * One contact: what was typed in, who else holds the number, the calls so far, and the work still allowed on it.
	 * A contact marked do-not-contact offers only the lifting of that mark.
	 */
	import { resolve } from '$app/paths';
	import { LinkedRecords } from '#lib/components/data/index.ts';
	import PagedTimeline from '#lib/components/data/PagedTimeline.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane, { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { Phone } from '#lib/icons/index.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';
	import { phoneLabel } from '#lib/utils/indian-formats.ts';
	import { liftDoNotContactMutation, setDoNotContactMutation } from '../mutations';
	import { callsList, contactQuery, tiersQuery } from '../queries';
	import {
		callEntry,
		contactActions,
		contactFacts,
		contactPlace,
		contactStatusLine,
		stateBadge
	} from '../view-models';
	import EditContactSheet from './EditContactSheet.svelte';
	import LogCallDialog from './LogCallDialog.svelte';
	import RejectDialog from './RejectDialog.svelte';
	import VerifyDialog from './VerifyDialog.svelte';

	let { id }: { id: string } = $props();

	const contact = contactQuery(() => id);
	const calls = callsList(() => id);
	const tiers = tiersQuery();
	const names = memberNamesQuery(() => {
		const mark = contact.data?.do_not_contact_mark.set_by_membership_id;
		const callers = calls.items.map((c) => c.logged_by_membership_id);
		return mark ? [mark, ...callers] : callers;
	});
	const who = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	let calling = $state(false);
	let verifying = $state(false);
	let rejecting = $state(false);
	let editing = $state(false);
	let marking = $state<'set' | 'lift'>();
	const mark = setDoNotContactMutation(() => id);
	const lift = liftDoNotContactMutation(() => id);

	const confirm = $derived(
		marking === 'lift'
			? {
					title: 'Lift do not contact',
					description: 'This number can be called and listed again. Say why.',
					confirmLabel: 'Lift do not contact',
					variant: 'default' as const,
					run: async (reason: string) => {
						await lift.mutateAsync(reason);
					}
				}
			: {
					title: 'Do not contact',
					description: 'Nobody calls or lists this number until the mark is lifted. Say why.',
					confirmLabel: 'Do not contact',
					variant: 'danger' as const,
					run: async (reason: string) => {
						await mark.mutateAsync(reason);
					}
				}
	);
	const actions = $derived(contact.data ? contactActions(contact.data) : undefined);
	const keys = $derived({
		l: actions?.call ? () => (calling = true) : undefined,
		e: actions?.edit ? () => (editing = true) : undefined
	});
</script>

<QueryState
	query={contact}
	noun="contact"
	notFound="This contact is no longer available."
	skeleton={detailSkeleton}
>
	{#snippet children(c)}
		{@const can = contactActions(c)}
		{@const state = stateBadge(c.state)}
		<DetailPane testId="contact-detail" {keys}>
			{#snippet title()}{c.contact_name}{/snippet}
			{#snippet meta()}{[phoneLabel(c.mobile_e164), contactPlace(c)]
					.filter(Boolean)
					.join(', ')}{/snippet}
			{#snippet badge()}
				<Badge variant={c.do_not_contact ? 'danger' : state.tone}>
					{c.do_not_contact ? 'Do not contact' : state.label}
				</Badge>
				{#if can.edit}
					<Button variant="ghost" size="sm" onclick={() => (editing = true)}>Edit</Button>
				{/if}
				{#if can.markDnc}
					<Button variant="ghost" size="sm" onclick={() => (marking = 'set')}>
						Do not contact
					</Button>
				{/if}
			{/snippet}

			{#if c.do_not_contact}
				<Alert variant="tray" tone="danger">
					Do not contact{c.do_not_contact_mark.set_at
						? `, marked ${formatDateTime(c.do_not_contact_mark.set_at)}`
						: ''}{c.do_not_contact_mark.set_by_membership_id
						? ` by ${who(c.do_not_contact_mark.set_by_membership_id)}`
						: ''}. {c.do_not_contact_mark.reason}
				</Alert>
			{/if}
			{#if contactStatusLine(c)}
				<Alert variant="tray" tone="info">{contactStatusLine(c)}</Alert>
			{/if}
			{#if c.state === 'rejected' && c.rejection_reason}
				<Alert variant="tray" tone="neutral">Rejected: {c.rejection_reason}</Alert>
			{/if}
			{#if c.duplicates.length > 0}
				<div class="flex flex-col gap-2">
					<h3 class="heading-sm">Same number</h3>
					<LinkedRecords
						label="Records with the same number"
						items={c.duplicates
							.filter((d) => d.kind === 'contact')
							.map((d) => ({
								href: resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', {
									view: 'contacts',
									id: d.id
								}),
								label: `Contact added ${formatDate(d.at)}`
							}))}
					/>
					{#if c.duplicates.some((d) => d.kind === 'lead')}
						<p class="body-sm text-muted-foreground">
							A lead in the catalogue also has this number.
						</p>
					{/if}
				</div>
			{/if}
			<DescriptionList items={contactFacts(c)} />
			<div class="flex flex-col gap-2">
				<h3 class="heading-sm">Calls</h3>
				<PagedTimeline
					list={calls}
					toEntry={(call) => callEntry(call, who)}
					icon={Phone}
					noun="calls"
					emptyTitle="No calls yet"
					emptyDescription="Log each call here, answered or not."
					testId="contact-calls"
				/>
			</div>

			{#snippet footer()}
				{#if can.liftDnc}
					<Button variant="secondary" onclick={() => (marking = 'lift')}>
						Lift do not contact
					</Button>
				{:else}
					{#if can.reject}
						<Button variant="ghost" onclick={() => (rejecting = true)}>Reject</Button>
					{/if}
					{#if can.call}
						<Button variant="secondary" onclick={() => (calling = true)}>Log call</Button>
					{/if}
					{#if can.verify}
						<Button disabled={!tiers.data} onclick={() => (verifying = true)}>Verify</Button>
					{/if}
				{/if}
			{/snippet}
		</DetailPane>

		<LogCallDialog bind:open={calling} {id} tiers={tiers.data ?? []} />
		<VerifyDialog bind:open={verifying} {id} tiers={tiers.data ?? []} />
		<RejectDialog bind:open={rejecting} {id} />
		<EditContactSheet bind:open={editing} contact={c} />
	{/snippet}
</QueryState>

<LazyComponent
	load={loadReasonConfirmDialog}
	when={marking !== undefined}
	onerror={() => (marking = undefined)}
	props={{
		open: marking !== undefined,
		onOpenChange: (next: boolean) => {
			if (!next) marking = undefined;
		},
		title: confirm.title,
		description: confirm.description,
		variant: confirm.variant,
		confirmLabel: confirm.confirmLabel,
		reasonLabel: 'Reason',
		reasonRequired: true,
		reasonMaxLength: 500,
		messages: {
			failed: 'The mark could not be changed. Try again.',
			forbidden: 'You cannot change this mark.',
			notFound: 'This contact is no longer available.'
		},
		onConfirm: confirm.run
	}}
/>
