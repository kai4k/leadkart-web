<script lang="ts">
	/**
	 * MyRemindersCard: the rep's today list, the reminders that remind me (the leads gateway's
	 * `GET /crm/reminders?responsible=me`, first page): mine, plus a leaver's that now wait on me as their manager,
	 * soonest first as Go sends them. Go's Home summary does not hold these (its follow-ups are the assignee's own,
	 * due today), so this card reads them itself; each row opens its lead.
	 */
	import { _ } from 'svelte-i18n';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { myReminderRows, myRemindersQuery } from '#lib/features/leads/index.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import { myReminderRow, translator } from '../row-views.ts';
	import RowList from './RowList.svelte';
	import Widget from './Widget.svelte';

	let { slot }: { slot: WidgetSlot } = $props();

	const query = myRemindersQuery();
	const t = $derived(translator($_));
	const rows = $derived(
		myReminderRows(query.data?.items ?? [], session.principal?.membershipId).map((r) =>
			myReminderRow(r, t)
		)
	);
</script>

<Widget
	{slot}
	title={$_('home.myReminders.title')}
	meta={query.data
		? $_('home.myReminders.meta', {
				values: { count: rows.length, more: query.data.has_more ? 'yes' : 'no' }
			})
		: undefined}
>
	<QueryState {query} noun={$_('home.myReminders.noun')}>
		<RowList {rows} app={slot.app} empty={$_('home.myReminders.empty')} />
	</QueryState>
</Widget>
