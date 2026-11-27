<script lang="ts">
	/**
	 * CampusCard: the owner's and the office's world. The company as a small isometric campus (leads come in at the
	 * gate, orders are taken in the hall, stock waits in the godown, dispatch fills the vans on the road, the team and
	 * the cash office stand across it): parcels queue in front of each station, vans sit where their shipment is.
	 *
	 * The drawing scales with the card (a viewBox). Each station has a label pin: its name and number, and a chip
	 * where something needs attention (amber for waiting, red for late; always in words). Pressing a pin opens that
	 * station's card (the peek). Below a narrow container the pins give up their chip words, then their names, and the
	 * peek drops under the drawing; the same facts are always one press away. Nothing here moves.
	 */
	import { untrack } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { AppPebble, Alert, Button } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import type { AppKey } from '#lib/config/nav.ts';
	import { Icon, Truck, X } from '#lib/icons/index.ts';
	import { formatClock, formatMoneyShort, formatMoneyWhole } from '#lib/utils/format.ts';
	import { useAppLinks } from '../app-links.ts';
	import { SCENE, viewRectOf } from '../campus-layout.ts';
	import { initialStation, pinsOf, vanPinsOf } from '../campus-pins.ts';
	import type { HomeKind, StationKey } from '../schemas.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import CampusArt from './CampusArt.svelte';
	import Widget from './Widget.svelte';

	let { slot, data, kind, asOf }: WidgetProps<'campus'> & { kind: HomeKind; asOf: string } =
		$props();

	const pins = $derived(pinsOf(data));
	const vans = $derived(vanPinsOf(data));
	const rect = $derived(viewRectOf(data.stations.map((s) => s.key)));
	let selected = $state<StationKey | null>(untrack(() => initialStation(data)));
	// a station that is no longer in the data (the Home refreshed) closes its card
	const open = $derived(
		selected !== null && data.stations.some((s) => s.key === selected) ? selected : null
	);
	const station = $derived(data.stations.find((s) => s.key === open));

	const links = useAppLinks();
	const link = (key: StationKey): string | undefined => links()[key as AppKey];
	const name = (key: StationKey) => $_('home.campus.name', { values: { key } });
	const unit = (key: StationKey, count: number) =>
		$_('home.campus.unit', { values: { key, count } });
	const attention = (key: StationKey, count: number) =>
		$_('home.campus.attention', { values: { key, count } });
</script>

<Widget
	{slot}
	title={$_('home.campus.title', { values: { kind } })}
	meta={$_('home.campus.meta', { values: { kind } })}
	class="@container/campus"
>
	<div class="campus-stage relative">
		<div
			class="campus-map relative mx-auto w-full"
			style:aspect-ratio="{rect.w} / {rect.h}"
			style:max-inline-size="calc(var(--size-fit-world) * {rect.w / rect.h})"
			data-scene="{SCENE.width}x{SCENE.height}"
		>
			<CampusArt campus={data} />
			<div class="pins absolute inset-0">
				{#each pins as pin (pin.key)}
					<button
						type="button"
						class="pin material-clay-sm"
						style:left="{pin.left}%"
						style:top="{pin.top}%"
						aria-pressed={open === pin.key}
						aria-label="{name(pin.key)}, {unit(pin.key, pin.count)}{pin.attention
							? `, ${attention(pin.key, pin.attention.count)}`
							: ''}"
						onclick={() => (selected = open === pin.key ? null : pin.key)}
					>
						<AppPebble app={pin.key} icon={APP_ICONS[pin.key]} size="xs" />
						<b class="pin-name">{name(pin.key)}</b>
						<span class="pin-count tabular-nums"
							>{pin.amountPaise !== undefined ? formatMoneyShort(pin.amountPaise) : pin.count}</span
						>
						{#if pin.attention}
							<span class="pin-chip {pin.attention.tone}">
								<span class="pin-chip-text">{attention(pin.key, pin.attention.count)}</span>
							</span>
						{/if}
					</button>
				{/each}
				{#each vans as van (van.id)}
					<span
						class="van-pin material-clay-sm {van.lateDays > 0 ? 'late' : ''}"
						style:left="{van.left}%"
						style:top="{van.top}%"
					>
						<Icon icon={Truck} size="xs" />
						<b>{van.city}</b>
						{#if van.lateDays > 0}
							<span class="van-late"
								>{$_('home.flag.lateDays', { values: { days: van.lateDays } })}</span
							>
						{/if}
					</span>
				{/each}
			</div>
		</div>

		{#if station}
			<aside class="peek material-milk" aria-label={name(station.key)}>
				<header class="flex items-start gap-3">
					<AppPebble app={station.key} icon={APP_ICONS[station.key]} size="sm" />
					<div class="min-w-0 flex-1">
						<h3 class="text-foreground text-base leading-tight font-semibold">
							{name(station.key)}
						</h3>
						<p class="text-muted-foreground text-meta">
							{station.amount_paise !== undefined
								? $_('home.campus.peek.payments.sub', {
										values: { amount: formatMoneyShort(station.amount_paise) }
									})
								: unit(station.key, station.count)}
						</p>
					</div>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={$_('home.campus.peek.close')}
						onclick={() => (selected = null)}><Icon icon={X} size="sm" /></Button
					>
				</header>

				{#if station.key === 'payments' && data.peeks?.payments}
					{@const p = data.peeks.payments}
					<Alert variant="tray" tone="danger">
						{$_('home.campus.peek.payments.overdue', {
							values: { amount: formatMoneyShort(p.overdue_paise), count: p.overdue_customers }
						})}
					</Alert>
					<ul class="peek-rows">
						{#each p.rows as row (row.id)}
							<li>
								<span class="min-w-0">
									<b class="block truncate">{row.name}</b>
									<span class="text-muted-foreground text-meta"
										>{$_('home.campus.peek.payments.row', {
											values: { days: row.days ?? 0, amount: formatMoneyWhole(row.amount_paise) }
										})}</span
									>
								</span>
							</li>
						{/each}
					</ul>
					<p class="text-muted-foreground text-meta">
						{$_('home.campus.peek.payments.came', {
							values: { amount: formatMoneyWhole(p.came_in_today_paise) }
						})}
					</p>
				{:else if station.key === 'dispatch' && data.peeks?.dispatch}
					{@const p = data.peeks.dispatch}
					{#if p.late > 0}
						<Alert variant="tray" tone="danger">
							{$_('home.campus.peek.dispatch.late', { values: { count: p.late } })}
						</Alert>
					{/if}
					<ul class="peek-rows">
						{#each p.rows as row (row.id)}
							<li>
								<span class="min-w-0">
									<b class="block truncate">{row.name}</b>
									<span class="text-muted-foreground text-meta"
										>{$_('home.campus.peek.dispatch.row', {
											values: { ref: row.ref ?? '', place: row.place ?? '', n: row.items ?? 0 }
										})}</span
									>
								</span>
							</li>
						{/each}
					</ul>
				{/if}

				{#if link(station.key)}
					<Button variant="ghost" size="sm" href={link(station.key)} class="self-start"
						>{$_('home.campus.peek.open', { values: { app: name(station.key) } })}</Button
					>
				{/if}
			</aside>
		{/if}
	</div>

	{#snippet footer()}
		<ul class="legend">
			<li><span class="swatch plain"></span>{$_('home.campus.legend.waiting')}</li>
			<li><span class="swatch over"></span>{$_('home.campus.legend.over')}</li>
			<li><span class="swatch late"></span>{$_('home.campus.legend.late')}</li>
			<li class="text-muted-foreground ms-auto">
				{$_('home.campus.legend.live', { values: { time: formatClock(asOf) } })}
			</li>
		</ul>
	{/snippet}
</Widget>

<style>
	.pin,
	.van-pin {
		position: absolute;
		transform: translate(-50%, -100%);
		display: inline-flex;
		align-items: center;
		gap: var(--spacing-1_5);
		padding-block: var(--spacing-0_5);
		padding-inline: var(--spacing-1) var(--spacing-2);
		border-radius: var(--radius-full);
		white-space: nowrap;
		font-size: var(--text-meta);
		color: var(--foreground);
	}
	.pin[aria-pressed='true'] {
		outline: var(--border-medium) solid var(--primary-indicator);
		outline-offset: var(--spacing-px);
	}
	.pin:focus-visible {
		outline: var(--border-medium) solid var(--ring);
		outline-offset: var(--spacing-0_5);
	}
	.pin-count {
		color: var(--foreground);
	}
	/* a status in words (never colour alone): amber needs attention, red is late or overdue */
	.pin-chip {
		display: inline-flex;
		align-items: center;
		min-inline-size: var(--spacing-4);
		min-block-size: var(--spacing-4);
		padding-inline: var(--spacing-1_5);
		border-radius: var(--radius-full);
	}
	.pin-chip.warning {
		background: var(--warning-soft);
		color: var(--warning);
	}
	.pin-chip.danger {
		background: var(--destructive-soft);
		color: var(--destructive);
	}
	.van-pin {
		transform: translate(-50%, 0);
		padding-inline: var(--spacing-2);
		pointer-events: none;
	}
	.van-pin.late {
		color: var(--destructive);
	}
	.van-late {
		color: var(--destructive);
	}

	.peek {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-3);
		padding: var(--spacing-3);
		border-radius: var(--radius-card);
		margin-block-start: var(--spacing-3);
	}
	.peek-rows {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
	}
	.peek-rows li {
		padding-block: var(--spacing-2);
		border-block-end: var(--border-thin) solid var(--border);
	}
	.peek-rows li:last-child {
		border-block-end: 0;
	}

	.legend {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--spacing-1) var(--spacing-3);
		inline-size: 100%;
		font-size: var(--text-meta);
		color: var(--muted-foreground);
	}
	.legend li {
		display: inline-flex;
		align-items: center;
		gap: var(--spacing-1_5);
	}
	.swatch {
		display: inline-block;
		inline-size: 0.875rem;
		block-size: 0.625rem;
		border-radius: 0.1875rem;
		border: 1px solid var(--border);
	}
	.swatch.plain {
		background: var(--card);
	}
	.swatch.over {
		background: var(--warning-indicator);
	}
	.swatch.late {
		background: var(--destructive-indicator);
	}

	/* a wide card puts the peek on the drawing's lower end; a narrow one keeps it under the drawing */
	@container campus (min-width: 36rem) {
		.campus-stage {
			display: block;
		}
		.peek {
			position: absolute;
			inset-inline-end: 0;
			inset-block-end: 0;
			inline-size: clamp(14rem, 34cqw, 17.5rem);
			margin: 0;
		}
	}
	/* simplify as the card narrows: the chip's words first, then the station names */
	@container campus (max-width: 44rem) {
		.pin-chip-text {
			display: none;
		}
	}
	@container campus (max-width: 22rem) {
		.pin-name {
			display: none;
		}
	}
</style>
