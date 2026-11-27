<script lang="ts">
	/**
	 * SettingsFrame: the one working sheet of a settings area (the company's, an account's), headed by the area's
	 * page header. The sections are the frame's nav (`SectionNav`: a vertical list on a wide desk, a segmented row
	 * or a menu when narrower); the open section is its pane, which scrolls inside itself, never the page. Each
	 * section is a sub-route rendered into `children`: a deep link per section, and links in a `<nav>` rather than
	 * the tabs pattern (WAI-ARIA). Page headers inside a section are section titles, not the `<h1>`
	 * (`NestedPageHeaders`).
	 *
	 * The trail is the area's crumbs, then the open section (the one matcher `isNavActive`): every area derives it
	 * here, never on its own.
	 */
	import type { ComponentProps, Snippet } from 'svelte';
	import { page } from '$app/state';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { isNavActive } from '#lib/config/nav.ts';
	import NestedPageHeaders from './NestedPageHeaders.svelte';
	import PageHeader from './PageHeader.svelte';
	import SectionNav from './SectionNav.svelte';

	type Header = ComponentProps<typeof PageHeader>;
	let {
		items,
		label,
		title,
		description,
		crumbs,
		meta,
		children
	}: {
		items: ComponentProps<typeof SectionNav>['items'];
		/** The nav's accessible name ("Account settings sections"). */
		label: string;
		/** The area's `<h1>` (the company's name, the person's). */
		title: string;
		description?: string;
		/** The area's own crumbs ("Settings / Account"); the open section is added after them. */
		crumbs: NonNullable<Header['crumbs']>;
		/** Beside the title (a status badge). */
		meta?: Snippet;
		children: Snippet;
	} = $props();

	const open = $derived(items.find((item) => isNavActive(page.url.pathname, item.href)));
	const trail = $derived([...crumbs, ...(open ? [{ label: open.label }] : [])]);
</script>

<PageHeader {title} {description} crumbs={trail} {meta} />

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
