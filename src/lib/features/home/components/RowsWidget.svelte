<script lang="ts">
	/**
	 * RowsWidget: a card that is a list of rows (Today, approvals, alerts, follow-ups, orders, invoices, reminders,
	 * activity). Each row is a `ListRow`: an app pebble or a monogram in front, the title and the sub-line, the chip
	 * (a status in words, never colour alone) and the amount behind. A row of an app the caller may open is a link
	 * to it; otherwise it is plain. No row, no list: the card says so in one quiet line.
	 */
	import type { Snippet } from 'svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { AppPebble, Avatar, Badge } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { initials } from '#lib/utils/person-name.ts';
	import { useAppLinks } from '../app-links.ts';
	import type { RowView } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import Widget from './Widget.svelte';

	type Props = {
		slot: WidgetSlot;
		title: string;
		meta?: string;
		rows: readonly RowView[];
		/** What the card says with no rows. */
		empty: string;
		footer?: Snippet;
	};
	let { slot, title, meta, rows, empty, footer }: Props = $props();

	const links = useAppLinks();
	/** A row leads to its own app, else to the card's; an app the caller cannot open gives no link. */
	const hrefOf = (row: RowView): string | undefined => links()[row.app ?? slot.app];
</script>

<Widget {slot} {title} {meta} {footer}>
	{#if rows.length === 0}
		<p class="text-muted-foreground text-meta py-6 text-center">{empty}</p>
	{:else}
		<ul class="m-0 flex list-none flex-col p-0">
			{#each rows as row (row.id)}
				<li class="border-border border-b last:border-b-0">
					<ListRow href={hrefOf(row)}>
						{#snippet leading()}
							{#if row.person}
								<Avatar initials={initials(row.person)} size="sm" />
							{:else if row.app}
								<AppPebble app={row.app} icon={APP_ICONS[row.app]} size="xs" />
							{/if}
						{/snippet}
						{#snippet title()}{row.title}{/snippet}
						{#snippet sub()}{row.sub ?? ''}{/snippet}
						{#snippet meta()}
							{#if row.meta}{row.meta}{/if}
							{#if row.chip}<Badge variant={row.chip.tone}>{row.chip.label}</Badge>{/if}
						{/snippet}
						{#snippet amount()}{row.amount ?? ''}{/snippet}
					</ListRow>
				</li>
			{/each}
		</ul>
	{/if}
</Widget>
