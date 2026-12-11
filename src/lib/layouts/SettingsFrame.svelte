<script lang="ts">
	/**
	 * SettingsFrame: the one working sheet of a settings area (the company's, an account's), headed by the area's
	 * page header. The sheet is the `SectionFrame`: the sections are the frame's nav (`SectionNav`), the open
	 * section is its pane, which scrolls inside itself, never the page. Each section is a sub-route rendered into
	 * `children`: a deep link per section, and links in a `<nav>` rather than the tabs pattern (WAI-ARIA). Page
	 * headers inside a section are section titles, not the `<h1>` (`NestedPageHeaders`, in the SectionFrame).
	 *
	 * The trail is the area's crumbs, then the open section (the one matcher `isNavActiveAt`): every area derives it
	 * here, never on its own.
	 */
	import type { ComponentProps, Snippet } from 'svelte';
	import { page } from '$app/state';
	import { isNavActiveAt } from '#lib/config/nav.ts';
	import PageHeader from './PageHeader.svelte';
	import SectionFrame from './SectionFrame.svelte';
	import SectionNav from './SectionNav.svelte';

	type Header = ComponentProps<typeof PageHeader>;
	let {
		items,
		label,
		title,
		description,
		crumbs,
		meta,
		actions,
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
		/** The area's own actions, in its page header (the company's Import a workbook). */
		actions?: Snippet;
		children: Snippet;
	} = $props();

	const open = $derived(items.find((item) => isNavActiveAt(page.url, item.href)));
	const trail = $derived([...crumbs, ...(open ? [{ label: open.label }] : [])]);
</script>

<PageHeader {title} {description} crumbs={trail} {meta} {actions} />

<SectionFrame title={open?.label}>
	{#snippet nav()}
		<SectionNav {items} {label} />
	{/snippet}
	{@render children()}
</SectionFrame>
