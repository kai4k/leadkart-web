<script lang="ts">
	/**
	 * A plain section of the company scope tree (profile, activity, settings) on the tree's sheet: the sections are
	 * its nav pane, the section its pane (`SectionFrame`). The Team and Roles sections are apps with their own list
	 * and detail: they take `ScopeSectionNav` as their frame's nav instead.
	 */
	import type { Snippet } from 'svelte';
	import SectionFrame from '#lib/layouts/SectionFrame.svelte';
	import ScopeSectionNav from './ScopeSectionNav.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<SectionFrame>
	{#snippet nav()}
		<ScopeSectionNav />
	{/snippet}
	{@render children()}
</SectionFrame>
