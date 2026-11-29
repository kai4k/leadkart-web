<script lang="ts">
	/**
	 * The company scope tree: an operator acting inside a company. The header is the tenant-context banner (the
	 * company's name is the page's `<h1>` there, with the Exit control: `tenantContextTitle` from this layout's
	 * load), and each section is ONE sheet under it whose nav pane lists the sections (`ScopeSectionNav`): the
	 * plain sections on `ScopeSection`, Team and Roles as their apps with the same nav. Page headers below are
	 * section titles (`NestedPageHeaders`), so the error page here keeps the banner's `<h1>` the only one.
	 */
	import type { Snippet } from 'svelte';
	import NestedPageHeaders from '#lib/layouts/NestedPageHeaders.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<!-- the sheet keeps a fit gap from the banner above it (the room a page header's own margin gives elsewhere) -->
<div class="pt-(--space-fit-sm)">
	<NestedPageHeaders>
		{@render children()}
	</NestedPageHeaders>
</div>
