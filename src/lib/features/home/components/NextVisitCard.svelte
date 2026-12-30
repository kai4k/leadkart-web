<script lang="ts">
	/**
	 * NextVisitCard: the rep's next stop: who, where and when, the one-line note, and the two things to do about it
	 * (the way there, and the lead). A lead the rep may not open gets no button: nothing is offered that is shut.
	 */
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/index.ts';
	import { formatClock, relativeTime } from '#lib/utils/format.ts';
	import { useAppLinks } from '../app-links.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './HomeWidgetCard.svelte';

	let { slot, data }: WidgetProps<'next_visit'> = $props();

	const links = useAppLinks();
	const leadHref = $derived(links().leads ? `${links().leads}/${data.lead_id}` : undefined);
	const where = $derived([data.area, data.city].filter(Boolean).join(', '));
	const directions = $derived(
		`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${data.name}, ${where}`)}`
	);
</script>

<Widget {slot} title={$_('home.nextVisit.title')} meta={relativeTime(data.at)}>
	<div class="flex flex-col gap-1">
		<p class="text-foreground text-xl font-semibold">{data.name}</p>
		<p class="text-muted-foreground text-meta">{where} · {formatClock(data.at)}</p>
	</div>
	{#if data.note}<p class="text-foreground text-sm">{data.note}</p>{/if}
	{#snippet footer()}
		<Button
			variant="secondary"
			size="sm"
			href={directions}
			target="_blank"
			rel="noopener noreferrer"
		>
			{$_('home.nextVisit.directions')}
		</Button>
		{#if leadHref}<Button size="sm" href={leadHref}>{$_('home.nextVisit.openLead')}</Button>{/if}
	{/snippet}
</Widget>
