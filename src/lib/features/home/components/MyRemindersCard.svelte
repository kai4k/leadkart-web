<script lang="ts">
	/**
	 * MyRemindersCard: the rep's today list, the reminders that remind me (the leads gateway's
	 * `GET /crm/reminders?responsible=me`, read by Home's own gateway, the first `HOME_LIST_ROWS` of them): mine, plus a leaver's that now wait on me
	 * as their manager, soonest first as Go sends them. Go's Home summary does not hold these (its follow-ups are the
	 * assignee's own, due today), so this card reads them itself; each row opens its lead. Go asks for the rows drawn and
	 * nothing more, and its answer carries no total, so the card names no count (RR2-M3: never count `items`).
	 */
	import { _ } from 'svelte-i18n';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { useAppLinks } from '../app-links.ts';
	import { HOME_LIST_ROWS } from '../list-rows.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import { myRemindersQuery } from '../queries.ts';
	import { myReminderRows } from '../view-models.ts';
	import { myReminderRow, translator } from '../row-views.ts';
	import { shownFooter, viewAll } from '../row-widgets.ts';
	import RowList from './RowList.svelte';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './HomeWidgetCard.svelte';

	let { slot }: { slot: WidgetSlot } = $props();

	const query = myRemindersQuery(HOME_LIST_ROWS);
	const t = $derived(translator($_));
	const title = $derived($_('home.myReminders.title'));
	const rows = $derived(
		myReminderRows(query.data?.items ?? [], session.principal?.membershipId).map((r) =>
			myReminderRow(r, t)
		)
	);
	const links = useAppLinks();
	const footer = $derived(
		shownFooter(
			{
				action: viewAll(t, 'followUpsToday', title, undefined, { followUpsResponsible: 'me' })
			},
			links()
		)
	);
</script>

{#snippet footerOf()}
	{#if footer}<ViewAllFooter {footer} />{/if}
{/snippet}

<Widget {slot} {title} footer={query.data && footer ? footerOf : undefined}>
	<QueryState {query} noun={$_('home.myReminders.noun')}>
		<RowList {rows} app={slot.app} empty={$_('home.myReminders.empty')} />
	</QueryState>
</Widget>
