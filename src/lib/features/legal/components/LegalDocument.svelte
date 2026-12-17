<script lang="ts">
	/**
	 * LegalDocument: one legal page (privacy, terms, grievance) on a sheet. The title is the page's one `<h1>` (an
	 * `<h2>` when `nested`, as in the catalogue), each section an `<h2>` (`<h3>` nested) with its paragraphs and an
	 * optional list. Plain text only: the documents are typed data, never markdown or HTML.
	 *
	 * From the screen-fit floor up the sheet fills the room its layout gives it and scrolls inside itself (a tab stop
	 * while, and only while, it scrolls, so a keyboard scrolls it too: createScrollFocusStop); on a `short` screen or a
	 * phone it takes its natural height, adds no tab stop, and the screen scrolls.
	 */
	import { _ } from 'svelte-i18n';
	import { createScrollFocusStop } from '#lib/hooks/use-scroll-focus-stop.svelte.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import type { LegalDocument } from '../types.ts';

	let { document, nested = false }: { document: LegalDocument; nested?: boolean } = $props();

	const titleId = $derived(`legal-${document.key}-title`);
	const scrollStop = createScrollFocusStop({ watchChildren: true });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (a scroll region a keyboard user must be able to scroll) -->
<article
	{@attach scrollStop.attach}
	aria-labelledby={titleId}
	tabindex={scrollStop.needed ? 0 : undefined}
	class="material-sheet rounded-sheet text-foreground focus-visible:ring-ring short:flex-none short:overflow-visible phone:flex-none phone:overflow-visible min-h-0 flex-1 overflow-y-auto px-(--space-fluid-card) py-(--space-fit-lg) outline-none focus-visible:ring-2"
	data-legal-document={document.key}
>
	<div class="stack mx-auto w-full max-w-3xl [--stack-gap:var(--space-fit-md)]">
		<header class="stack stack-tight">
			<svelte:element this={nested ? 'h2' : 'h1'} id={titleId} class="h2">
				{document.title}
			</svelte:element>
			<p class="text-muted-foreground text-meta">
				{$_('legal.updatedOn')}
				<time datetime={document.updatedOn}>{formatDate(document.updatedOn)}</time>
			</p>
		</header>
		{#each document.sections as section (section.heading)}
			<section class="stack stack-tight">
				<svelte:element this={nested ? 'h3' : 'h2'} class="h4">{section.heading}</svelte:element>
				{#each section.paragraphs as paragraph, index (index)}
					<p class="body-md">{paragraph}</p>
				{/each}
				{#if section.list}
					<ul class="body-md stack stack-tight list-disc ps-6">
						{#each section.list as item, index (index)}
							<li>{item}</li>
						{/each}
					</ul>
				{/if}
			</section>
		{/each}
	</div>
</article>
