<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Card, Badge, Button, Skeleton, EmptyState } from '#lib/components/ui/index.ts';
	import ReasonConfirmDialog from '#lib/components/feedback/ReasonConfirmDialog.svelte';
	import InfiniteListFooter from '#lib/components/data/InfiniteListFooter.svelte';
	import { Icon, Bell, Check, X } from '#lib/icons/index.ts';
	import { createDialogState, type InfiniteList } from '#lib/hooks/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import type { ReminderDto } from '../schemas';
	import { REMINDER_KIND_LABEL } from '../view-models';
	import { reminderMutation } from '../queries';

	/**
	 * RemindersList: the pending reminders of a lead, with who holds each (a reminder follows its lead, and a leaver's
	 * waits with their manager: `responsible_membership_id`). A reminder is marked sent, or cancelled with a reason.
	 */
	type Props = {
		list: InfiniteList<ReminderDto>;
		/** Resolves a membership id to a name ("(left)" for a leaver). */
		nameOf: (membershipId: string) => string;
		/** The person may mark and cancel (crm.leads.manage). */
		mayAct: boolean;
	};
	let { list, nameOf, mayAct }: Props = $props();

	const mutation = reminderMutation();
	const cancelling = createDialogState<ReminderDto>();

	const holder = (r: ReminderDto) => r.responsible_membership_id ?? r.assigned_to_membership_id;
</script>

{#if list.state === 'pending'}
	<div class="stack stack-tight">
		{#each [0, 1] as i (i)}
			<Skeleton class="h-16 w-full rounded-md" />
		{/each}
	</div>
{:else if list.state === 'empty'}
	<EmptyState
		icon={Bell}
		title="No reminders"
		description="Schedule a callback or a manual reminder during call logging."
	/>
{:else}
	<div class="stack stack-tight">
		{#each list.items as r (r.id)}
			<Card.Root>
				<Card.Content>
					<div class="cluster cluster-spread items-start">
						<div class="stack stack-tight min-w-0">
							<div class="cluster cluster-tight">
								<Icon icon={Bell} size="xs" />
								<span class="label text-foreground">{REMINDER_KIND_LABEL[r.type]}</span>
								<span class="caption text-muted-foreground">· {relativeTime(r.due_at)}</span>
								{#if new Date(r.due_at).getTime() < Date.now()}
									<Badge variant="danger" size="sm">Overdue</Badge>
								{/if}
							</div>
							{#if r.notes}
								<p class="body-sm text-muted-foreground">{r.notes}</p>
							{/if}
							<p class="caption text-subtle-foreground">With {nameOf(holder(r))}</p>
						</div>
						{#if mayAct}
							<div class="cluster cluster-tight">
								<Button size="sm" variant="ghost" onclick={() => cancelling.show(r)}>
									<Icon icon={X} size="xs" /> Cancel
								</Button>
								<Button size="sm" onclick={() => mutation.mutate({ id: r.id })}>
									<Icon icon={Check} size="xs" /> Mark sent
								</Button>
							</div>
						{/if}
					</div>
				</Card.Content>
			</Card.Root>
		{/each}
	</div>
	<InfiniteListFooter {list} />
{/if}

<ReasonConfirmDialog
	bind:open={cancelling.open}
	onOpenChange={cancelling.onOpenChange}
	title="Cancel this reminder"
	description="It stays on the record as cancelled. Say why."
	confirmLabel="Cancel reminder"
	messages={{
		failed: $_('reasonConfirm.cancelReminder.failed'),
		forbidden: $_('reasonConfirm.cancelReminder.forbidden'),
		notFound: $_('reasonConfirm.cancelReminder.notFound')
	}}
	onConfirm={async (reason) => {
		const target = cancelling.target;
		if (target) await mutation.mutateAsync({ id: target.id, cancel: { reason } });
	}}
/>
