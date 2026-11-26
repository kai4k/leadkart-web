<script lang="ts">
	/**
	 * SettingsFrame: the one working sheet of a settings area (the company's, an account's). The sections are the
	 * frame's nav (`SectionNav`: a vertical list on a wide desk, a segmented row or a menu when narrower); the open
	 * section is its pane, which scrolls inside itself, never the page. Each section is a sub-route rendered into
	 * `children`: a deep link per section, and links in a `<nav>` rather than the tabs pattern (WAI-ARIA).
	 * Page headers inside a section are section titles, not the `<h1>` (`NestedPageHeaders`).
	 */
	import type { ComponentProps, Snippet } from 'svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import NestedPageHeaders from './NestedPageHeaders.svelte';
	import SectionNav from './SectionNav.svelte';

	let {
		items,
		label,
		children
	}: {
		items: ComponentProps<typeof SectionNav>['items'];
		/** The nav's accessible name ("Account settings sections"). */
		label: string;
		children: Snippet;
	} = $props();
</script>

<div data-app-fit>
	<AppFrame>
		{#snippet nav()}
			<SectionNav {items} {label} />
		{/snippet}
		{#snippet list()}
			<div class="p-4 @min-[760px]/app-frame:p-6">
				<NestedPageHeaders>
					{@render children()}
				</NestedPageHeaders>
			</div>
		{/snippet}
	</AppFrame>
</div>
