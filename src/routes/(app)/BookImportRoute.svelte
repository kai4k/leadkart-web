<script lang="ts">
	/**
	 * The company workbook import, shared by its two pages (a company's own Settings, `/settings/import`, and LeadKart
	 * staff in a company's scope, `/operator/scope/import`). Composed here, in the routes: the kinds the person may import
	 * (each kind's import permission, as Go gates its bulk endpoint; in a scope, as Go allows them there) are read from
	 * the session, so the import feature stays a leaf. The page (`BookImport`) is one lazy entry of the import area
	 * (`scripts/size/areas.mjs`), fetched as the page opens; nothing of it is on any app's first load.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { LoadingState } from '#lib/components/feedback/index.ts';
	import { NAV_ROUTES } from '#lib/config/nav.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import type { WorkbookKindKey } from '#lib/features/imports/index.ts';

	let { scope = 'own' }: { scope?: 'own' | 'operator' } = $props();

	/** The permission each kind's bulk endpoint needs (Go's gates; `nav.ts` guards each kind's own page with it). */
	const IMPORTS: Record<WorkbookKindKey, string> = {
		suppliers: P.purchaseSuppliersImport,
		products: P.inventoryCatalogImport,
		batches: P.inventoryCatalogImport,
		customer_accounts: P.ordersCustomersImport,
		opening_bills: P.ordersCustomersImport
	};

	// In a company's scope Go answers every purchase, inventory and orders write (a dry run is a POST too) with 403
	// tenant_scope_read_only: only the identity routes are writable under X-Tenant-Id. Until the BFF writes through an
	// impersonation session, an operator reads the workbook and imports none of it.
	const may = $derived(
		scope === 'operator'
			? []
			: (Object.keys(IMPORTS) as WorkbookKindKey[]).filter((key) => session.can(IMPORTS[key]))
	);
	const back = $derived(scope === 'operator' ? NAV_ROUTES.scopeProfile : NAV_ROUTES.tenantSettings);

	const bookImportPage = () =>
		import('#lib/features/imports/book-app.ts').then((m) => ({ default: m.BookImport }));
</script>

<LazyComponent load={bookImportPage} props={{ may, back: { href: back.href, label: back.label } }}>
	{#snippet fallback()}
		<LoadingState label="Loading the import" />
	{/snippet}
</LazyComponent>
