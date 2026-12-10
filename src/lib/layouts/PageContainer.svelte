<script lang="ts">
	/**
	 * PageContainer: the page's width cap (`--shell-content-max`, `layouts.css`). The screen carries the
	 * gutter, so the page adds no horizontal padding of its own. Pages put their `PageHeader` and content
	 * inside it; nothing else caps width. Its end room is `--shell-page-end`, which a sticky pane reads too.
	 */
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="mx-auto w-full max-w-(--shell-content-max) pb-(--shell-page-end)">
	{@render children()}
</div>
