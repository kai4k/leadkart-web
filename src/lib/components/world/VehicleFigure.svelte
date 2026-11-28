<script lang="ts">
	/**
	 * VehicleFigure: one vehicle standing at a ground point and facing one way, painted from `vehicleParts` (the
	 * boxes back to front, the wheels, the rider's head). It does not move: `WorldVehicle` drives it along a road
	 * with its two faces, and a parked vehicle (the Home campus's vans) is just this.
	 */
	import IsoBox from './IsoBox.svelte';
	import type { Heading, Point } from './iso.ts';
	import { vehicleParts, type PartRole, type VehicleKind } from './vehicles.ts';

	interface Props {
		kind?: VehicleKind;
		at: Point;
		heading: Heading;
		/** its identity colour (a token): the van's cab, the rider */
		accent?: string;
		/** the neutral body (a token); a van that is late wears its warning colour on the cargo body too */
		body?: string;
	}

	let { kind = 'van', at, heading, accent = 'var(--app-dispatch)', body }: Props = $props();

	const parts = $derived(vehicleParts(kind, at, heading));

	/** the neutral parts; the rest (the cab, the rider) wear the accent */
	const fillOf = (role: PartRole): string =>
		role === 'body'
			? (body ?? 'var(--card)')
			: role === 'frame'
				? 'var(--muted-foreground)'
				: accent;
</script>

{#each parts.boxes as p (p.role)}
	<IsoBox box={p.box} fill={fillOf(p.role)} />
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

<style>
	.wheel {
		fill: var(--muted-foreground);
	}
</style>
