<script lang="ts">
	/**
	 * SectionFrame: an area's sections on one working sheet (an AppFrame in a `data-app-fit` host). The area's
	 * section nav (`SectionNav`) is the frame's nav pane: a vertical list on a wide desk, a segmented row or a menu
	 * when narrower. The open section is its one pane, which scrolls inside itself, never the page. Page headers
	 * inside a section are section titles, not the `<h1>` (`NestedPageHeaders`).
	 *
	 * The settings areas draw it under their page header (`SettingsFrame`); the company scope tree draws it for its
	 * own sections (the tenant-context banner heads that page). An app with its own list and detail in such an
	 * area (Team, Roles) takes the same nav as its own AppFrame's `nav` instead.
	 */
	import type { Snippet } from 'svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import NestedPageHeaders from './NestedPageHeaders.svelte';

	/** `title`: the open section's name, the pane's while it is a tab stop of its own (AppFrame `listTitle`). */
	let { nav, title, children }: { nav: Snippet; title?: string; children: Snippet } = $props();
</script>

<div data-app-fit>
	<AppFrame {nav} listTitle={title}>
		{#snippet list()}
			<div class="@min-pane-2/app-frame:p-6 p-4">
				<NestedPageHeaders>
					{@render children()}
				</NestedPageHeaders>
			</div>
		{/snippet}
	</AppFrame>
</div>
