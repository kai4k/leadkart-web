<script lang="ts">
	/**
	 * The company workbook import: the kinds the person may import are those their import permissions allow (as Go gates each
	 * bulk endpoint), read from the session, so the import feature stays a leaf; a row of any other kind is read and not
	 * sent. An operator imports while impersonating the company's admin. The page (`BookImport`) is one lazy entry of the import area (`scripts/size/areas.mjs`), fetched as the page opens.
	 */
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { canSee, NAV_ROUTES, type NavRoute } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { importableKinds } from '#lib/features/imports/index.ts';
	import { loadBookImport } from '#lib/features/imports/lazy.ts';

	const mayOpen = (route: NavRoute) => canSee(session.capabilities, route, session.inTenantContext);

	const may = $derived(importableKinds((permission) => session.can(permission)));
	// Settings when the person may open it; an import permission alone does not open it
	const back = $derived(
		mayOpen(NAV_ROUTES.tenantSettings) ? NAV_ROUTES.tenantSettings : NAV_ROUTES.home
	);
</script>

<svelte:head><title>Import a workbook · LeadKart</title></svelte:head>

<LazyPage
	load={loadBookImport}
	props={{ may, back: { href: back.href, label: back.label } }}
	noun="the import"
/>
