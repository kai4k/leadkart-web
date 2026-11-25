<script lang="ts">
	/**
	 * The live preview tile of the Look and feel panel: a miniature desk (wallpaper, glass bar, screen, dock)
	 * that follows the person's choices AS THEY MAKE THEM. Palette and mode re-skin it through the tokens it
	 * paints with (they are on `<html>`); dock position, auto-hide, density and transparency come from the
	 * preferences store, as `data-lp-*` attributes on the tile (so the material layer stays the one reader of
	 * the transparency attribute on `<html>`). Decorative: the radio groups are the control, and the checked radios are
	 * what a screen reader reads. Colours come from tokens only.
	 */
	import { getPreferences } from '#lib/features/preferences/index.ts';

	const prefs = getPreferences();
</script>

<span
	class="lp"
	data-look-preview
	data-lp-dock={prefs.dock}
	data-lp-hide={prefs.autoHideDock}
	data-lp-density={prefs.density}
	data-lp-level={prefs.transparency}
	aria-hidden="true"
>
	<span class="lp-bar"><i></i><i></i><b></b></span>
	<span class="lp-screen"><i></i><i></i><i></i><i></i></span>
	<span class="lp-dock"><i></i><i></i><i></i></span>
</span>

<style>
	.lp {
		--lp-bar: 0.55;
		--lp-gap: var(--spacing-1_5);
		display: grid;
		grid-template-columns: 1fr;
		grid-template-rows: auto 1fr auto;
		gap: var(--spacing-1);
		padding: var(--spacing-1_5);
		block-size: 9rem;
		overflow: hidden;
		border: var(--border-thin) solid var(--border);
		border-radius: var(--radius-lg);
		background:
			radial-gradient(54% 60% at 0% 0%, var(--wall-2), transparent 70%),
			radial-gradient(54% 60% at 100% 100%, var(--wall-3), transparent 70%),
			linear-gradient(180deg, var(--wall-1), var(--wall-2));
	}
	.lp-bar,
	.lp-dock {
		display: flex;
		align-items: center;
		gap: var(--spacing-1);
		padding-inline: var(--spacing-1_5);
		background: var(--card);
		border: var(--border-thin) solid var(--border);
		border-radius: var(--radius-full);
		opacity: var(--lp-bar);
	}
	.lp-bar {
		grid-column: 1 / -1;
		block-size: var(--spacing-4);
	}
	.lp-bar i {
		inline-size: var(--spacing-1_5);
		block-size: var(--spacing-1_5);
		border-radius: var(--radius-full);
		background: var(--primary-indicator);
	}
	.lp-bar b {
		margin-inline-start: auto;
		inline-size: var(--spacing-6);
		block-size: var(--spacing-2);
		border-radius: var(--radius-full);
		background: var(--primary-indicator);
	}
	.lp-screen {
		display: flex;
		flex-direction: column;
		gap: var(--lp-gap);
		min-block-size: 0;
		padding: var(--spacing-1_5);
	}
	.lp-screen i {
		display: block;
		block-size: var(--spacing-2);
		border-radius: var(--spacing-0_5);
		background: var(--card);
		border: var(--border-thin) solid var(--border);
	}
	.lp-screen i:nth-child(1) {
		inline-size: 33%;
	}
	.lp-screen i:nth-child(2) {
		inline-size: 66%;
	}
	.lp-screen i:nth-child(3) {
		inline-size: 100%;
	}
	.lp-screen i:nth-child(4) {
		inline-size: 50%;
	}
	.lp-dock {
		justify-self: center;
		block-size: var(--spacing-5);
		padding-inline: var(--spacing-2);
		transition: opacity 0.2s var(--ease-out);
	}
	.lp-dock i {
		inline-size: var(--spacing-3);
		block-size: var(--spacing-3);
		border-radius: var(--radius-full);
		background: var(--primary-indicator);
	}
	.lp-dock i:nth-child(2) {
		background: var(--brand-2-500);
	}
	.lp-dock i:nth-child(3) {
		background: var(--muted-foreground);
	}

	/* dock position: a rail beside the screen */
	.lp[data-lp-dock='side'] {
		grid-template-columns: var(--spacing-6) 1fr;
		grid-template-rows: auto 1fr;
	}
	.lp[data-lp-dock='side'] .lp-dock {
		grid-column: 1;
		grid-row: 2;
		flex-direction: column;
		justify-self: stretch;
		block-size: auto;
		padding-inline: 0;
		padding-block: var(--spacing-2);
	}
	.lp[data-lp-dock='side'] .lp-screen {
		grid-column: 2;
		grid-row: 2;
	}
	/* auto-hide: the dock is there, but faint (it waits at the edge) */
	.lp[data-lp-hide='on'] .lp-dock {
		opacity: 0.3;
	}
	/* density: how tight the rows sit */
	.lp[data-lp-density='compact'] {
		--lp-gap: var(--spacing-0_5);
	}
	/* transparency: the bar and the dock at the level of see-through (flat colours, NOT a backdrop filter) */
	.lp[data-lp-level='reduced'] {
		--lp-bar: 0.85;
	}
	.lp[data-lp-level='off'] {
		--lp-bar: 1;
	}
</style>
