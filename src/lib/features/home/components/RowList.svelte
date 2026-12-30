<script lang="ts">
	/**
	 * RowList: the rows of a Home list card (Today, approvals, alerts, follow-ups, reminders, orders, invoices,
	 * activity). Each row is a `ListRow`: an app pebble or a monogram in front, the title (two lines before it is cut)
	 * and the sub-line led by the chip (a status in words, never colour alone), and the amount behind. A row of an app the caller may open is a link to
	 * it (to its own record when it names one); otherwise it is plain. No row, no list: one quiet line says so.
	 */
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { AppPebble, Avatar, Badge } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import type { AppKey } from '#lib/config/nav.ts';
	import { initials } from '#lib/utils/person-name.ts';
	import { useAppLinks } from '../app-links.ts';
	import { handOver, useDrill, type DrillLink } from '../home-drill-links.ts';
	import type { RowView } from '../row-views.ts';

	type Props = {
		rows: readonly RowView[];
		/** The card's app: where a row with no app of its own leads. */
		app: AppKey;
		/** What the card says with no rows. */
		empty: string;
	};
	let { rows, app, empty }: Props = $props();

	const links = useAppLinks();
	const drillOf = useDrill();
	/**
	 * A row about a figure opens the list behind it; else it leads to its own app, else to the card's. An app the caller
	 * cannot open gives no link.
	 */
	function linkOf(row: RowView): Partial<DrillLink> {
		if (row.drill) return drillOf(row.drill) ?? {};
		const base = links()[row.to ?? row.app ?? app];
		return { href: base && row.path ? `${base}/${row.path}` : base };
	}
</script>

{#if rows.length === 0}
	{#if empty}
		<p class="text-muted-foreground text-meta py-(--space-fit-md) text-center">{empty}</p>
	{/if}
{:else}
	<ul class="m-0 flex list-none flex-col p-0">
		{#each rows as row (row.id)}
			{@const link = linkOf(row)}
			<li class="border-border border-b last:border-b-0">
				<ListRow
					href={link.href}
					onclick={link.href ? handOver({ href: link.href, state: link.state }) : undefined}
					wrap
				>
					{#snippet leading()}
						{#if row.person}
							<Avatar initials={initials(row.person)} size="sm" />
						{:else if row.app}
							<AppPebble app={row.app} icon={APP_ICONS[row.app]} size="xs" />
						{/if}
					{/snippet}
					{#snippet title()}{row.title}{/snippet}
					<!-- the status leads the sub-line, so a narrow lane keeps the title's width for its key words and
					     numbers and the status is never cut -->
					{#snippet sub()}
						{#if row.chip}<Badge
								variant={row.chip.tone}
								size="sm"
								class="me-1.5 py-0 align-middle leading-none"
							>
								{row.chip.label}
							</Badge>{/if}{row.sub ?? ''}
					{/snippet}
					{#snippet meta()}{#if row.meta}{row.meta}{/if}{/snippet}
					{#snippet amount()}{row.amount ?? ''}{/snippet}
				</ListRow>
			</li>
		{/each}
	</ul>
{/if}
