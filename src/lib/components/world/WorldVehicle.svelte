<script lang="ts">
	/**
	 * WorldVehicle: a van or a field rep's bike on a straight road of the world, from `from` to `to` (one ground
	 * axis), stopping at `via` on the way (halfway when none is given), turning round at the far end and coming back.
	 *
	 * The motion is CSS only and moves `transform` alone (`world-drive`, `world-face-*` in animations.css): the run is
	 * custom properties the keyframes read, the cycle and the start point (a negative delay, so the vehicles are
	 * spread along their roads when the page opens) are two more. It is drawn facing both ways and the keyframes
	 * show one face at a time, switching while it stands at an end, so it turns round instead of reversing. Under
	 * reduced motion there is no animation at all: it stands at `from`. While the scene is marked paused
	 * (`data-world-paused`, page hidden or off-screen) it holds still where it is.
	 */
	import IsoBox from './IsoBox.svelte';
	import WorldLabel from './WorldLabel.svelte';
	import { headingOf, reverse, type Point } from './iso.ts';
	import { vehicleParts, type PartRole, type VehicleKind } from './vehicles.ts';

	interface Props {
		from: Point;
		to: Point;
		/** a stop on the way out */
		via?: Point;
		kind?: VehicleKind;
		/** its identity colour (a token): the van's cab, the rider */
		accent?: string;
		/** one round trip, in seconds */
		duration?: number;
		/** how far into its round trip it is when the page opens, in seconds */
		delay?: number;
		/** words riding with it */
		label?: string;
		/** where the words ride: over its roof, or under its wheels (out of the way of the places' names) */
		labelSide?: 'above' | 'below';
	}

	let {
		from,
		to,
		via,
		kind = 'van',
		accent = 'var(--app-dispatch)',
		duration = 32,
		delay = 0,
		label,
		labelSide = 'above'
	}: Props = $props();

	const out = $derived(headingOf(from, to));
	const faces = $derived([
		{ face: 'out', heading: out },
		{ face: 'back', heading: reverse(out) }
	] as const);
	const stop = $derived<Point>(via ?? [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
	const labelAt = $derived(labelSide === 'above' ? vehicleParts(kind, from, out).top : from);

	/** the neutral parts; the rest (the cab, the rider) wear the accent */
	const NEUTRAL: Partial<Record<PartRole, string>> = {
		body: 'var(--card)',
		frame: 'var(--muted-foreground)'
	};
	const fill = (role: PartRole): string => NEUTRAL[role] ?? accent;
	const px = (n: number): string => `${Math.round(n * 10) / 10}px`;
</script>

<g
	class="world-vehicle"
	data-heading={out}
	style:--world-dx={px(to[0] - from[0])}
	style:--world-dy={px(to[1] - from[1])}
	style:--world-mx={px(stop[0] - from[0])}
	style:--world-my={px(stop[1] - from[1])}
	style:--world-cycle={`${duration}s`}
	style:--world-delay={`${-delay}s`}
>
	{#each faces as f (f.face)}
		{@const parts = vehicleParts(kind, from, f.heading)}
		<g class="face" data-face={f.face} data-heading={f.heading}>
			{#each parts.boxes as p (p.role)}
				<IsoBox box={p.box} fill={fill(p.role)} />
			{/each}
			{#each parts.wheels as w, i (i)}
				<ellipse
					class="wheel"
					cx={w[0]}
					cy={w[1] - parts.wheel.z}
					rx={parts.wheel.rx}
					ry={parts.wheel.ry}
				/>
			{/each}
			{#if parts.head}
				<circle cx={parts.head.at[0]} cy={parts.head.at[1]} r={parts.head.r} style:fill={accent} />
			{/if}
		</g>
	{/each}
	{#if label}
		<WorldLabel at={labelAt} text={label} side={labelSide} />
	{/if}
</g>

<style>
	/* the run: transform only, eased into and out of every stop */
	.world-vehicle {
		animation: world-drive var(--world-cycle, 32s) var(--ease-in-out) var(--world-delay, 0s)
			infinite;
	}
	/* one face at a time; the switch happens while it stands at an end */
	.face {
		animation: world-face-out var(--world-cycle, 32s) step-end var(--world-delay, 0s) infinite;
	}
	.face[data-face='back'] {
		transform: scale(0);
		animation-name: world-face-back;
	}
	:global([data-world-paused]) .world-vehicle,
	:global([data-world-paused]) .face {
		animation-play-state: paused;
	}
	@media (prefers-reduced-motion: reduce) {
		.world-vehicle,
		.face {
			animation: none;
		}
	}
	.wheel {
		fill: var(--muted-foreground);
	}
</style>
