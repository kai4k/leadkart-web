<script lang="ts">
	import { resolve } from '$app/paths';
	import { Badge, Card, EmptyState, Skeleton } from '#lib/components/ui/index.ts';
	import { Bell } from '#lib/icons/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';
	import { myRemindersQuery } from '../queries';
	import { myReminderRows } from '../view-models';

	/**
	 * MyReminders: the reminders that remind me (`GET /crm/reminders?responsible=me`): mine, plus a leaver's that wait
	 * with me as their manager. The first page is the person's own pending list; each row opens its lead.
	 */
	const query = myRemindersQuery();
	const rows = $derived(myReminderRows(query.data?.items ?? [], session.principal?.membershipId));
</script>

<Card.Root data-testid="my-reminders">
	<Card.Header>
		<Card.Title>My reminders</Card.Title>
	</Card.Header>
	<Card.Content>
		{#if query.isPending}
			<Skeleton class="h-12 w-full rounded-md" />
		{:else if query.isError}
			<p class="body-sm text-destructive">{getListErrorMessage(query.error, 'reminders')}</p>
		{:else if rows.length === 0}
			<EmptyState icon={Bell} title="Nothing due" description="No reminders are waiting on you." />
		{:else}
			<ul class="stack stack-tight list-none">
				{#each rows as r (r.id)}
					<li class="cluster cluster-spread">
						<a class="link" href={resolve('/(app)/leads/[id=uuid]', { id: r.leadId })}>
							{r.kind}{r.notes ? ` · ${r.notes}` : ''}
						</a>
						<span class="cluster cluster-tight">
							{#if r.standingIn}<Badge variant="info" size="sm">Held for a leaver</Badge>{/if}
							{#if r.overdue}<Badge variant="danger" size="sm">Overdue</Badge>{/if}
							<span class="caption text-muted-foreground">{relativeTime(r.dueAt)}</span>
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</Card.Content>
</Card.Root>
