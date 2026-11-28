<script lang="ts">
	/**
	 * AuthArt: the sign-in panel's drawing: a small living LeadKart world (`auth-scene.ts`). The plant, the godown
	 * (where stock is packed) and dispatch along the company's road; the distributor and the chemist up the town road;
	 * vans carrying stock between them and a field rep riding out to the chemist, each place named on a tag beside
	 * it. Built from the shared world pieces (`components/world`), so the Home campus draws with the same boxes,
	 * road and vehicles.
	 *
	 * Decorative (`aria-hidden`, the drawing and its names alike): the panel's text carries the meaning. The drawing is one SVG viewBox, `meet`-scaled
	 * to whatever room the panel has left, so it never sets the panel's height; the names are HTML at a fixed text
	 * size over it (`WorldStage`), so they stay readable however small the drawing gets, and are left out when it
	 * is too small to hold them. The vehicles move by transform only, never under reduced motion, and hold still
	 * while the page is hidden or the drawing is off-screen (`WorldScene`).
	 */
	import { _ } from 'svelte-i18n';
	import IsoBox from '#lib/components/world/IsoBox.svelte';
	import WorldName from '#lib/components/world/WorldName.svelte';
	import WorldRoad from '#lib/components/world/WorldRoad.svelte';
	import WorldStage from '#lib/components/world/WorldStage.svelte';
	import WorldVehicle from '#lib/components/world/WorldVehicle.svelte';
	import { lifted } from '#lib/components/world/iso.ts';
	import {
		PLACES,
		PLACES_BACK_TO_FRONT,
		PLATES,
		ROADS,
		ROAD_HALF,
		ROOF,
		TRIPS,
		VIEW,
		leaderOf,
		riderTag
	} from './auth-scene.ts';
</script>

<!-- Out of flow: its aspect ratio would otherwise give it a height of its own (the column's width x its viewBox) and
	make the panel, and the frame, taller than the screen. It fills the box the panel has left, `meet`-scaled. -->
<WorldStage
	width={VIEW.width}
	height={VIEW.height}
	data-auth-art
	class="absolute inset-0 size-full"
>
	{#each PLATES as plate, i (i)}
		<IsoBox box={plate} fill="var(--card)" />
	{/each}
	{#each ROADS as [from, to], i (i)}
		<WorldRoad {from} {to} half={ROAD_HALF} dash={{ width: 1.6, on: 6, off: 8 }} />
	{/each}

	{#each PLACES_BACK_TO_FRONT as place (place.label)}
		<IsoBox box={place.hall} />
		<IsoBox
			box={lifted({ ...place.hall, h: ROOF }, place.hall.h)}
			fill={`var(--app-${place.app})`}
		/>
		{#if place.stack}
			<IsoBox box={place.stack} />
			<IsoBox
				box={lifted({ ...place.stack, h: ROOF }, place.stack.h)}
				fill="var(--muted-foreground)"
			/>
		{/if}
	{/each}
	{#each TRIPS as trip, i (i)}
		<WorldVehicle
			kind={trip.kind}
			from={trip.from}
			via={trip.via}
			to={trip.to}
			accent={`var(--app-${trip.app})`}
			duration={trip.duration}
			delay={trip.delay}
		/>
	{/each}

	<!-- the leaders last: one crossing a road passes over the vans, never under them; the tags (HTML) cover their ends -->
	{#each PLACES as place (place.label)}
		{@const [from, to] = leaderOf(place)}
		<line class="leader" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
	{/each}

	{#snippet names()}
		{#each PLACES as place (place.label)}
			<WorldName at={place.tag.at} anchor={place.tag.anchor} text={$_(place.label)} />
		{/each}
		{#each TRIPS as trip, i (i)}
			{#if trip.label}
				{@const tag = riderTag(trip)}
				<WorldName at={tag.at} anchor={tag.anchor} text={$_(trip.label)} ride={trip} />
			{/if}
		{/each}
	{/snippet}
</WorldStage>

<style>
	.leader {
		stroke: var(--muted-foreground);
		stroke-width: 1.2;
		stroke-linecap: round;
	}
</style>
