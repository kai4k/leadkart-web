<script lang="ts">
	/**
	 * The company workbook import (`/settings/import`), composed here, in the routes: the kinds the person may import
	 * are those whose own import page they may open (`nav.ts` guards each with its kind's import permission, as Go gates
	 * the bulk endpoint), read from the session, so the import feature stays a leaf. An operator imports while
	 * impersonating the company's admin. The page (`BookImport`) is one lazy entry of the import area
	 * (`scripts/size/areas.mjs`), fetched as the page opens; nothing of it is on any app's first load.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { LoadingState } from '#lib/components/feedback/index.ts';
	import { canSee, NAV_ROUTES, routeForPath, type NavRoute } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { WORKBOOK_PAGES, type WorkbookKindKey } from '#lib/features/imports/index.ts';

	const mayOpen = (route: NavRoute | null) =>
		route !== null && canSee(session.capabilities, route, session.inTenantContext);

	const may = $derived(
		(Object.keys(WORKBOOK_PAGES) as WorkbookKindKey[]).filter((key) =>
			mayOpen(routeForPath(WORKBOOK_PAGES[key].href))
		)
	);
	// Settings when the person may open it; an import permission alone does not open it
	const back = $derived(
		mayOpen(NAV_ROUTES.tenantSettings) ? NAV_ROUTES.tenantSettings : NAV_ROUTES.home
	);

	const bookImportPage = () =>
		import('#lib/features/imports/book-app.ts').then((m) => ({ default: m.BookImport }));
</script>

<LazyComponent load={bookImportPage} props={{ may, back: { href: back.href, label: back.label } }}>
	{#snippet fallback()}
		<LoadingState label="Loading the import" />
	{/snippet}
</LazyComponent>
