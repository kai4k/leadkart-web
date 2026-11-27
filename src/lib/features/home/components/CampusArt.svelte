<script lang="ts">
	/**
	 * CampusArt: the isometric campus as one SVG (spec: "the world"). It scales with its container (the viewBox is
	 * the scene's own units), so there is no size in code; under a container that cannot show the detail, the
	 * labels (HTML, around it) simplify and the drawing just gets smaller. Every colour is a token; nothing in it
	 * moves (the world stands still: a van sits where its shipment is).
	 *
	 * Draw order is back to front by the front corner's `y`, the one rule an isometric scene needs.
	 */
	import { _ } from 'svelte-i18n';
	import IsoBox from '#lib/components/world/IsoBox.svelte';
	import { quad, type Box, type Point } from '#lib/components/world/iso.ts';
	import {
		BUILDINGS,
		type Building,
		GROUND,
		INVOICE,
		LOTS,
		PARCEL,
		POSTS,
		ROAD,
		ROAD_DASH,
		TREES,
		VAN,
		queueOf,
		vanAt,
		vansOf,
		viewBoxOf,
		type ParcelTone
	} from '../campus-layout.ts';
	import type { Campus } from '../schemas.ts';

	let { campus }: { campus: Campus } = $props();

	const present = $derived(new Set(campus.stations.map((s) => s.key)));
	const viewBox = $derived(viewBoxOf([...present]));

	const PARCEL_FILL: Record<ParcelTone, string> = {
		plain: 'var(--card)',
		over: 'var(--warning-indicator)',
		late: 'var(--destructive-indicator)'
	};

	type Drawable =
		| { key: number; type: 'building'; building: Building }
		| { key: number; type: 'parcel'; at: Point; tone: ParcelTone; flat: boolean }
		| { key: number; type: 'van'; at: Point; late: boolean }
		| { key: number; type: 'post'; box: Box }
		| { key: number; type: 'tree'; at: Point };

	const drawables = $derived.by<Drawable[]>(() => {
		const out: Drawable[] = [];
		for (const building of BUILDINGS) {
			if (!present.has(building.key)) continue;
			out.push({ key: Math.max(...building.walls.map((w) => w.y)), type: 'building', building });
		}
		for (const s of campus.stations) {
			for (const q of queueOf(s)) {
				out.push({
					key: q.at[1],
					type: 'parcel',
					at: q.at,
					tone: q.tone,
					flat: s.key === 'payments'
				});
			}
		}
		if (present.has('dispatch'))
			for (const box of POSTS) out.push({ key: box.y, type: 'post', box });
		vansOf(campus.vans ?? []).forEach((v, i) => {
			const at = vanAt(i);
			out.push({ key: at[1], type: 'van', at, late: v.late_days > 0 });
		});
		for (const at of TREES) out.push({ key: at[1], type: 'tree', at });
		return out.sort((p, q) => p.key - q.key);
	});

	const pt = ([x, y]: Point) => `${x},${y}`;
</script>

<svg
	{viewBox}
	preserveAspectRatio="xMidYMid meet"
	role="img"
	aria-label={$_('home.campus.art')}
	class="block size-full overflow-visible"
>
	<IsoBox box={GROUND.plate} fill="var(--tray)" />
	<IsoBox box={GROUND.isle} fill="var(--card)" />
	<IsoBox box={GROUND.outcrop} fill="var(--card)" />
	{#each LOTS as lot, i (i)}
		<polygon points={quad(...lot)} class="lot" />
	{/each}
	<polygon points={quad(...ROAD)} class="road" />
	<line
		x1={ROAD_DASH.from[0]}
		y1={ROAD_DASH.from[1]}
		x2={ROAD_DASH.to[0]}
		y2={ROAD_DASH.to[1]}
		class="dash"
	/>

	{#each drawables as d, i (i)}
		{#if d.type === 'building'}
			{#each d.building.walls as wall, w (w)}
				<IsoBox box={wall} />
			{/each}
			{#each d.building.roof as slab, r (r)}
				<IsoBox box={slab} fill={`var(--app-${d.building.key})`} />
			{/each}
		{:else if d.type === 'parcel'}
			{@const shape = d.flat ? INVOICE : PARCEL}
			<IsoBox
				box={{ x: d.at[0], y: d.at[1], ...shape }}
				fill={d.flat && d.tone === 'plain' ? 'var(--card)' : PARCEL_FILL[d.tone]}
			/>
		{:else if d.type === 'post'}
			<IsoBox box={d.box} fill="var(--muted-foreground)" />
		{:else if d.type === 'van'}
			{@const body = { x: d.at[0], y: d.at[1], ...VAN.body }}
			{@const cab = {
				x: d.at[0] + VAN.cab.dx,
				y: d.at[1] + VAN.cab.dy,
				a: VAN.cab.a,
				b: VAN.cab.b,
				h: VAN.cab.h
			}}
			<ellipse cx={d.at[0] + 6} cy={d.at[1] + 2} rx="22" ry="7" class="shadow" />
			<IsoBox box={body} fill={d.late ? 'var(--destructive-indicator)' : 'var(--card)'} />
			<IsoBox box={cab} fill={d.late ? 'var(--destructive-indicator)' : 'var(--card)'} />
		{:else}
			<ellipse cx={d.at[0]} cy={d.at[1]} rx="7.9" ry="3.4" class="shadow" />
			<line x1={d.at[0]} y1={d.at[1]} x2={d.at[0]} y2={d.at[1] - 13} class="trunk" />
			<polyline
				points={`${pt([d.at[0] - 9, d.at[1] - 13])} ${pt([d.at[0], d.at[1] - 34])} ${pt([d.at[0] + 9, d.at[1] - 13])}`}
				class="crown"
			/>
		{/if}
	{/each}
</svg>

<style>
	.lot {
		fill: var(--tray);
		stroke: var(--tray);
		stroke-width: 6;
		stroke-linejoin: round;
	}
	.road {
		fill: var(--muted);
	}
	.dash {
		stroke: var(--card);
		stroke-width: 2.6;
		stroke-dasharray: 8 12;
		stroke-linecap: round;
	}
	.shadow {
		fill: var(--foreground);
		opacity: 0.16;
	}
	.trunk {
		stroke: var(--muted-foreground);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.crown {
		fill: var(--success-soft);
		stroke: var(--success-soft);
		stroke-width: 10;
		stroke-linejoin: round;
	}
</style>
