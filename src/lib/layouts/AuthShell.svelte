<script lang="ts">
	/**
	 * AuthShell: the "Split desk" frame of every signed-out page. The palette's wallpaper (the one the desk
	 * has) carries a calm brand panel on the left (the lockup, a line on what LeadKart does, three proof points) and
	 * the form on a sheet on the right. On a phone the panel goes and the logo sits on top of the sheet. The surface
	 * follows the user's mode and palette like every other page (`<html data-mode data-palette>` from the SSR cookie).
	 *
	 *   <div frame>
	 *     <header>              the logo, below lg only
	 *     <aside aria-label>    AuthBrandPanel, lg and up (hidden, so out of the a11y tree, below)
	 *     <main#main-content>   the page's sheet: the skip link lands here, the form owns the <h1>;
	 *                           the legal links (LegalLinksWithSupport) under the sheet
	 *
	 * One brand mark per screen: the aside on desktop, the header on a phone. Screen fit (owner rule, 2026-12-10): the
	 * frame is one fluid layout with block-size clamps (`--space-fit-*`); it fits with no document scroll from the
	 * 1280 x 768 floor up. Below the floor, with the brand panel shown (lg), the frame keeps the floor's height
	 * (`--screen-fit-floor`) and the document scrolls, so the panel's drawing keeps the room its names need. No glass
	 * here: the sheet is opaque, so there is no blur to budget on these pages.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { BrandIcon, BrandWordmark } from '#lib/components/ui/index.ts';
	import AuthBrandPanel from './AuthBrandPanel.svelte';
	import LegalLinksWithSupport from './LegalLinksWithSupport.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<!-- One full-height box: the grid's `min-h-dvh` (border-box, so its padding is inside it; from lg never under the
	screen-fit floor); the wallpaper box grows with it. A second `min-h-dvh` around it would only add a box to keep in
	step. -->
<div class="text-foreground bg-(image:--wallpaper) bg-fixed" data-auth-frame>
	<div
		class="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] gap-(--space-fit-md) p-(--space-fit-md) lg:min-h-[max(100dvh,var(--screen-fit-floor))] lg:grid-cols-2 lg:grid-rows-1 lg:gap-(--space-fit-lg) lg:p-(--space-fit-lg)"
	>
		<header class="flex items-center gap-3 lg:hidden">
			<BrandIcon class="size-10 shrink-0" />
			<BrandWordmark decorative class="text-foreground h-4" />
		</header>

		<aside
			aria-label={$_('common.brandName')}
			class="hidden min-h-0 px-(--space-fluid-frame) lg:flex lg:flex-col"
		>
			<AuthBrandPanel />
		</aside>

		<main id="main-content" tabindex="-1" class="flex min-h-0 flex-col outline-none">
			{@render children()}
			<LegalLinksWithSupport align="center" class="shrink-0 pt-(--space-fit-sm)" />
		</main>
	</div>
</div>
