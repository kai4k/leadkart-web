<script lang="ts">
	/** WorkdayCard: the caller's own day: start or end it, the time worked and where the daily report stands. */
	import { _ } from 'svelte-i18n';
	import { Button } from '#lib/components/ui/index.ts';
	import { dayStampMutation, hours } from '#lib/features/attendance/index.ts';
	import { formatClock } from '#lib/utils/format.ts';
	import { useAppLinks } from '../app-links.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './HomeWidgetCard.svelte';

	let { slot, data }: WidgetProps<'workday'> = $props();

	const links = useAppLinks();
	const stamp = dayStampMutation();
	const next = $derived(
		data.state === 'not_started' ? 'start' : data.state === 'working' ? 'end' : undefined
	);
	const reportHref = $derived(data.report_mode === 'off' ? undefined : links().dailyReport);
</script>

<Widget
	{slot}
	title={$_('home.workday.title')}
	meta={$_('home.workday.state', { values: { state: data.state } })}
>
	<div class="flex flex-col gap-1">
		<p class="text-foreground text-sm">
			{#if data.started_at}
				{$_('home.workday.since', {
					values: { time: formatClock(data.started_at), worked: hours(data.worked_minutes) }
				})}
				{#if data.late}· {$_('home.workday.late')}{/if}
			{:else}
				{$_('home.workday.notStarted')}
			{/if}
		</p>
		{#if data.report_mode !== 'off'}
			<p class="text-muted-foreground text-meta">
				{$_('home.workday.report', {
					values: {
						state: data.report_state ?? 'none',
						required: String(data.report_mode === 'required')
					}
				})}
			</p>
		{/if}
	</div>
	{#snippet footer()}
		{#if next}
			<Button
				variant="secondary"
				size="sm"
				disabled={stamp.isPending}
				onclick={() => stamp.mutate(next)}
			>
				{next === 'start' ? $_('home.workday.start') : $_('home.workday.end')}
			</Button>
		{/if}
		{#if reportHref}
			<Button variant="secondary" size="sm" href={reportHref}>
				{$_('home.workday.openReport')}
			</Button>
		{/if}
	{/snippet}
</Widget>
