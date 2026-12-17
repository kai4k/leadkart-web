<script lang="ts">
	/**
	 * One option of the Look and feel panel: a radio tile with a preview and its visible label. A `wireframe`
	 * preview is a miniature of the shell (bar, screen, dock) built from the colour tokens and picked by
	 * `data-preview="{group}-{value}"` (pure CSS, no inline style); a `swatch` is the palette's logo tile,
	 * picked by `data-swatch="{group}-{value}"`; a `plain` tile is its label alone. Colours come only from tokens, so the previews follow the
	 * page's own mode and palette, except the mode and swatch tiles, which paint what each option looks
	 * like whatever is selected (`--palette-*`, `--neutral-*`; the one place components read those).
	 */
	import * as RadioGroup from '#lib/components/ui/radio-group/index.ts';
	import type { PreferenceKey } from '#lib/features/preferences/index.ts';
	import type { TileKind } from './customizer-config.ts';

	let {
		group,
		value,
		label,
		kind
	}: {
		group: PreferenceKey;
		value: string;
		label: string;
		kind: TileKind;
	} = $props();

	const id = $derived(`${group}-${value}`);
</script>

<RadioGroup.Tile {value}>
	{#if kind === 'wireframe'}
		<span
			class="cz-preview border-border group-aria-checked/tile:border-primary-indicator group-aria-checked/tile:ring-primary-indicator group-aria-checked/tile:ring-offset-popover block h-28 w-full overflow-hidden rounded-lg border group-aria-checked/tile:ring-2 group-aria-checked/tile:ring-offset-2"
			data-preview={id}
			aria-hidden="true"
		>
			<span class="cz-dots">
				<i></i><i></i><i></i>
			</span>
			<span class="cz-frame">
				<span class="cz-top"></span>
				<span class="cz-body">
					<i></i><i></i><i></i><i></i><b></b>
				</span>
				<span class="cz-nav"></span>
			</span>
		</span>
	{:else if kind === 'swatch'}
		<span
			class="cz-swatch border-border group-aria-checked/tile:ring-primary-indicator group-aria-checked/tile:ring-offset-popover mx-auto block size-10 rounded-full border group-aria-checked/tile:ring-2 group-aria-checked/tile:ring-offset-2"
			data-swatch={id}
			aria-hidden="true"
		></span>
	{/if}
	<span
		class="text-foreground group-aria-checked/tile:text-primary-text text-center text-sm font-medium"
	>
		{label}
	</span>
</RadioGroup.Tile>

<style>
	/* ── wireframe previews ─────────────────────────────────────────────────────── */
	.cz-preview {
		--cz-page: var(--muted);
		--cz-pane: var(--card);
		--cz-line: var(--border);
		--cz-body-gap: var(--spacing-1);
		display: grid;
		grid-template-rows: auto 1fr;
		background: var(--cz-page);
	}
	.cz-dots {
		display: flex;
		gap: var(--spacing-1);
		padding: var(--spacing-1_5) var(--spacing-2);
		background: var(--cz-pane);
		border-block-end: var(--border-thin) solid var(--cz-line);
	}
	.cz-dots i {
		inline-size: var(--spacing-1_5);
		block-size: var(--spacing-1_5);
		border-radius: var(--radius-full);
		background: var(--destructive-indicator);
	}
	.cz-dots i:nth-child(2) {
		background: var(--success-indicator);
	}
	.cz-dots i:nth-child(3) {
		background: var(--warning-indicator);
	}

	/* the shell in miniature: the bar on top, the screen, the dock under it */
	.cz-frame {
		display: grid;
		grid-template-columns: 1fr;
		grid-template-rows: auto 1fr auto;
		min-block-size: 0;
	}
	.cz-top {
		grid-column: 1;
		grid-row: 1;
		block-size: var(--spacing-3);
		margin: var(--spacing-1) var(--spacing-1) 0;
		background: var(--cz-pane);
		border: var(--border-thin) solid var(--cz-line);
		border-radius: var(--radius-full);
	}
	.cz-body {
		grid-column: 1;
		grid-row: 2;
		display: flex;
		flex-direction: column;
		gap: var(--cz-body-gap);
		padding: var(--spacing-1_5);
		min-inline-size: 0;
	}
	.cz-body i {
		display: block;
		block-size: var(--spacing-1_5);
		border-radius: var(--spacing-0_5);
		background: var(--cz-pane);
		border: var(--border-thin) solid var(--cz-line);
	}
	.cz-body i:nth-child(1) {
		inline-size: 33%;
	}
	.cz-body i:nth-child(2) {
		inline-size: 50%;
	}
	.cz-body i:nth-child(3) {
		inline-size: 100%;
	}
	.cz-body i:nth-child(4) {
		inline-size: 66%;
	}
	.cz-body b {
		display: block;
		inline-size: 40%;
		block-size: var(--spacing-2);
		border-radius: var(--spacing-0_5);
		background: var(--primary-indicator);
	}
	.cz-nav {
		grid-column: 1;
		grid-row: 3;
		block-size: var(--spacing-2);
		margin: 0 30% var(--spacing-1);
		border-radius: var(--radius-full);
		background: var(--primary-indicator);
	}

	/* transparency: a striped page under the bar and the dock, which are drawn as flat colours at
	   a level of see-through (NOT a backdrop filter: a tile per option would be a filtered layer each) */
	[data-preview^='transparency-'] {
		--cz-page: repeating-linear-gradient(
			135deg,
			var(--muted) 0 var(--spacing-1),
			var(--primary-soft) var(--spacing-1) var(--spacing-2)
		);
	}
	[data-preview='transparency-glass'] .cz-top,
	[data-preview='transparency-glass'] .cz-nav {
		opacity: 0.55;
	}
	[data-preview='transparency-reduced'] .cz-top,
	[data-preview='transparency-reduced'] .cz-nav {
		opacity: 0.85;
	}

	/* mode: what the mode looks like, whatever mode the page is in */
	[data-preview='mode-light'] {
		--cz-page: var(--palette-gray-100);
		--cz-pane: var(--palette-gray-50);
		--cz-line: var(--palette-gray-200);
	}
	[data-preview='mode-dark'] {
		--cz-page: var(--neutral-default-950);
		--cz-pane: var(--neutral-default-900);
		--cz-line: var(--neutral-default-800);
	}
	[data-preview='mode-auto'] {
		--cz-page: transparent;
		--cz-pane: transparent;
		--cz-line: transparent;
		background: linear-gradient(
			105deg,
			var(--palette-gray-100) 50%,
			var(--neutral-default-950) 50%
		);
	}
	[data-preview='mode-auto'] .cz-dots,
	[data-preview='mode-auto'] .cz-top {
		background: transparent;
		border-color: transparent;
	}
	[data-preview='mode-auto'] .cz-body i {
		background: var(--palette-gray-400);
		border-color: transparent;
	}

	/* dock position: a pill under the screen, or a strip beside it */
	[data-preview='dock-side'] .cz-frame {
		grid-template-columns: 1fr var(--spacing-3);
		grid-template-rows: auto 1fr;
	}
	[data-preview='dock-side'] .cz-top {
		grid-column: 1 / -1;
	}
	[data-preview='dock-side'] .cz-body {
		grid-column: 1;
		grid-row: 2;
	}
	[data-preview='dock-side'] .cz-nav {
		grid-column: 2;
		grid-row: 2;
		margin: var(--spacing-1) var(--spacing-1) var(--spacing-1) 0;
		block-size: auto;
	}
	[data-preview='autoHideDock-on'] .cz-nav {
		opacity: 0.35;
		block-size: var(--spacing-1);
	}

	/* density: how tight the rows sit */
	[data-preview='density-comfortable'] {
		--cz-body-gap: var(--spacing-1_5);
	}
	[data-preview='density-compact'] {
		--cz-body-gap: var(--spacing-0_5);
	}

	/* ── swatches ───────────────────────────────────────────────────────────────── */
	/* a palette is its logo tile: the L in the brand colour, the K in the second piece */
	[data-swatch^='palette-'] {
		background: linear-gradient(135deg, var(--sw-l) 50%, var(--sw-k) 50%);
	}
	[data-swatch='palette-iris'] {
		--sw-l: var(--palette-iris-500);
		--sw-k: var(--palette-iris-k-500);
	}
	[data-swatch='palette-ocean'] {
		--sw-l: var(--palette-ocean-500);
		--sw-k: var(--palette-ocean-k-500);
	}
	[data-swatch='palette-coral'] {
		--sw-l: var(--palette-coral-500);
		--sw-k: var(--palette-coral-k-500);
	}
	[data-swatch='palette-emerald'] {
		--sw-l: var(--palette-emerald-500);
		--sw-k: var(--palette-emerald-k-500);
	}
</style>
