<script lang="ts">
	/**
	 * The `(public)` group: pages anyone may read, signed in or not (the legal pages). No session read and no
	 * `clearUserBrowserState` (that is `(auth)`'s, on arrival at a sign-in page): a signed-in person who opens Terms
	 * from the app footer comes back to their cached data and drafts.
	 *
	 * A plain reading frame: the brand mark (a link home), the page, the legal links. The frame is the one screen
	 * (`[data-shell=screen]`) and a size container named `desk`, so `short:` and `phone:` read it as they read the app
	 * shell. From the screen-fit floor (1280 x 768) up the frame fills the viewport and never scrolls: the document
	 * scrolls inside its own sheet (LegalDocument). On a `short` screen or a phone the sheet takes its natural height
	 * and the screen scrolls.
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { BrandIcon, BrandWordmark } from '#lib/components/ui/index.ts';
	import LegalLinksWithSupport from '#lib/layouts/LegalLinksWithSupport.svelte';

	let { children } = $props();
</script>

<div class="text-foreground fixed inset-0 bg-(image:--wallpaper) [container:desk/size]">
	<div
		data-shell="screen"
		class="mx-auto flex h-full max-w-(--shell-content-max) flex-col gap-(--space-fit-md) overflow-auto p-(--space-fit-md) lg:p-(--space-fit-lg)"
	>
		<header>
			<a
				href={resolve('/')}
				aria-label={$_('legal.home')}
				class="focus-visible:ring-ring inline-flex items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:outline-none"
			>
				<BrandIcon class="size-10 shrink-0" />
				<BrandWordmark decorative class="text-foreground h-4" />
			</a>
		</header>
		<main id="main-content" tabindex="-1" class="flex min-h-0 flex-1 flex-col outline-none">
			{@render children()}
		</main>
		<footer>
			<LegalLinksWithSupport />
		</footer>
	</div>
</div>
