<script lang="ts" module>
	import { useAppLinks, type AppLinks, type HomeLinkKey } from '../app-links.ts';

	/** What a list card ends with: a quiet note on the left, "View all" into the owning app on the right. */
	export interface ViewAll {
		readonly note?: string;
		readonly action?: { readonly label: string; readonly link: HomeLinkKey };
	}

	/** Whether the card has a footer to draw: a note, or a link to an app the caller may open. */
	export function showsFooter(footer: ViewAll | undefined, links: AppLinks): footer is ViewAll {
		return (
			footer !== undefined && Boolean(footer.note || (footer.action && links[footer.action.link]))
		);
	}
</script>

<script lang="ts">
	/**
	 * ViewAllFooter: the one footer of every Home list card (the card shows the top rows, the rest is one click away).
	 * The link is drawn only for an app the caller may open (`useAppLinks`), so Home never offers a door that is shut;
	 * `showsFooter` says whether the card has a footer at all, so a card with neither note nor link keeps none.
	 */
	import { Button } from '#lib/components/ui/index.ts';

	let { footer }: { footer: ViewAll } = $props();

	const links = useAppLinks();
	const href = $derived(footer.action ? links()[footer.action.link] : undefined);
</script>

<span class="text-muted-foreground text-meta min-w-0">{footer.note ?? ''}</span>
{#if footer.action && href}
	<Button variant="secondary" size="sm" {href}>{footer.action.label}</Button>
{/if}
