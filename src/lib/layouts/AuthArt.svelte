<script lang="ts">
	/**
	 * AuthArt: the sign-in panel's drawing: a small living LeadKart world (`auth-scene.ts`). The plant, the godown
	 * (where stock is packed) and dispatch along the company's road; the distributor and the chemist up the town road;
	 * vans carrying stock between them and a field rep riding out to the chemist, each place named on a tag beside
	 * it. Built from the shared world pieces
	 * (`components/world`), so the Home campus draws with the same boxes, labels and vehicles.
	 *
	 * Decorative (`aria-hidden`): the panel's text carries the meaning. One SVG viewBox, `meet`-scaled to whatever
	 * room the panel has left, so it never sets the panel's height. The vehicles move by transform only, never under
	 * reduced motion, and hold still while the page is hidden or the drawing is off-screen (`WorldScene`).
	 */
	import { _ } from 'svelte-i18n';
	import IsoBox from '#lib/components/world/IsoBox.svelte';
	import WorldLabel from '#lib/components/world/WorldLabel.svelte';
	import WorldScene from '#lib/components/world/WorldScene.svelte';
	import WorldVehicle from '#lib/components/world/WorldVehicle.svelte';
	import WorldRoad from '#lib/components/world/WorldRoad.svelte';
	import { lifted } from '#lib/components/world/iso.ts';
	import {
		PLACES,
		PLACES_BACK_TO_FRONT,
		PLATES,
		REACH,
		ROADS,
		ROAD_HALF,
		ROOF,
		TRIPS,
		VIEW
	} from './auth-scene.ts';
</script>

<!-- Out of flow: its aspect ratio would otherwise give it a height of its own (the column's width x its viewBox) and
	make the panel, and the frame, taller than the screen. It fills the box the panel has left, `meet`-scaled. -->
<WorldScene
	viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
	data-auth-art
	class="absolute inset-0 block size-full"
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
			label={trip.label ? $_(trip.label) : undefined}
			labelSide="below"
		/>
	{/each}

	<!-- the names last: a leader crossing a road passes over the vans, never under them -->
	{#each PLACES as place (place.label)}
		<WorldLabel
			at={place.tag.at}
			side={place.tag.side}
			tagAt={place.tag.tagAt}
			reach={REACH}
			text={$_(place.label)}
		/>
	{/each}
</WorldScene>

