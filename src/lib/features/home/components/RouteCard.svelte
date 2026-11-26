<script lang="ts">
	/**
	 * RouteCard: the field rep's world, "My route today". The stops in order, as numbered stones on one curve:
	 * visited ones green with a check and the route behind them solid, the next one named, the rest dotted ahead;
	 * leads near the route are small pins. It is a picture of order, not of geography (the stops are spread along
	 * a fixed curve until Go sends coordinates), and every stop is also in the list under it, in words, with its
	 * time, so nothing depends on the drawing. The drawing is a viewBox: it scales to the card.
	 */
	import { _ } from 'svelte-i18n';
	import { formatClock } from '#lib/utils/format.ts';
	import { nearbyPoints, pathThrough, routePoints, ROUTE_VIEW } from '../route-layout.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './Widget.svelte';

	let { slot, data }: WidgetProps<'route'> = $props();

	const points = $derived(routePoints(data.stops.length));
	const doneAt = $derived(data.stops.findLastIndex((s) => s.state === 'done'));
	const donePath = $derived(doneAt >= 0 ? pathThrough(points.slice(0, doneAt + 1)) : '');
	const aheadPath = $derived(pathThrough(points.slice(Math.max(doneAt, 0))));
	const nearby = $derived(nearbyPoints(data.leads_nearby.length));
	const visited = $derived(data.stops.filter((s) => s.state === 'done').length);
	const ORIGIN: readonly [number, number] = [0, 0];
	const placed = $derived(
		data.stops.map((stop, i) => ({ stop, at: points[i] ?? ORIGIN, number: i + 1 }))
	);
	const pins = $derived(
		data.leads_nearby.slice(0, nearby.length).map((lead, i) => ({ lead, at: nearby[i] ?? ORIGIN }))
	);
</script>

<Widget
	{slot}
	title={$_('home.route.title')}
	meta={$_('home.route.meta', { values: { visits: data.stops.length, done: visited } })}
>
	<div class="material-tray rounded-card overflow-hidden">
		<svg
			viewBox="0 0 {ROUTE_VIEW.width} {ROUTE_VIEW.height}"
			role="img"
			aria-label={$_('home.route.art', { values: { visits: data.stops.length, done: visited } })}
			class="block h-auto max-h-80 w-full"
		>
			{#if donePath}<path d={donePath} class="done" />{/if}
			<path d={aheadPath} class="ahead" />
			{#each pins as { lead, at } (lead.id)}
				<circle cx={at[0]} cy={at[1]} r="7" class="lead" />
				<text x={at[0] + 14} y={at[1] + 5} class="label">{lead.name}</text>
			{/each}
			{#each placed as { stop, at, number } (stop.id)}
				<circle cx={at[0]} cy={at[1]} r="17" class="stone {stop.state}" />
				<text x={at[0]} y={at[1] + 5} text-anchor="middle" class="num {stop.state}"
					>{stop.state === 'done' ? '✓' : number}</text
				>
				{#if stop.state === 'next'}
					<text x={at[0]} y={at[1] - 28} text-anchor="middle" class="label strong">{stop.name}</text
					>
				{/if}
			{/each}
		</svg>
	</div>
	<ol class="m-0 flex list-none flex-col gap-1 p-0">
		{#each data.stops as stop, i (stop.id)}
			<li
				class="text-meta flex items-baseline gap-2"
				aria-current={stop.state === 'next' ? 'step' : undefined}
			>
				<span class="text-muted-foreground w-5 text-end tabular-nums">{i + 1}</span>
				<span class={stop.state === 'next' ? 'text-foreground font-semibold' : 'text-foreground'}
					>{stop.name}</span
				>
				<span class="text-muted-foreground">{stop.area} · {formatClock(stop.at)}</span>
				<span class="text-muted-foreground ms-auto"
					>{$_('home.route.state', { values: { state: stop.state } })}</span
				>
			</li>
		{/each}
	</ol>
</Widget>

<style>
	.done {
		fill: none;
		stroke: var(--success-indicator);
		stroke-width: 5;
		stroke-linecap: round;
	}
	.ahead {
		fill: none;
		stroke: var(--primary-indicator);
		stroke-width: 4;
		stroke-dasharray: 1 10;
		stroke-linecap: round;
	}
	.stone {
		stroke-width: 3;
	}
	.stone.done {
		fill: var(--success-indicator);
		stroke: var(--card);
	}
	.stone.next {
		fill: var(--card);
		stroke: var(--primary-indicator);
	}
	.stone.todo {
		fill: var(--card);
		stroke: var(--border);
	}
	.num {
		font-size: var(--text-meta);
		font-weight: 600;
		fill: var(--foreground);
	}
	.num.done {
		fill: var(--card);
	}
	.lead {
		fill: var(--primary-soft);
		stroke: var(--primary-indicator);
		stroke-width: 2;
	}
	.label {
		font-size: var(--text-meta);
		fill: var(--muted-foreground);
	}
	.label.strong {
		fill: var(--foreground);
		font-weight: 600;
	}
</style>
