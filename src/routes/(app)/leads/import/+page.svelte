<script lang="ts">
	/**
	 * The leads workbook import: the company's leads, then their follow-ups, in one upload (`BookImport` over the leads
	 * workbook, one lazy entry of the import area). The kinds the person may import are what their import permission
	 * allows, read from the session; a row Go holds goes to the Leads Import inbox.
	 */
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { NAV_ROUTES } from '#lib/config/nav.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { importableKinds } from '#lib/features/imports/index.ts';
	import { loadLeadsBookImport } from '#lib/features/imports/lazy.ts';

	const may = $derived(importableKinds((permission) => session.can(permission)));
</script>

<svelte:head><title>Import leads · LeadKart</title></svelte:head>

<LazyPage
	load={loadLeadsBookImport}
	props={{ may, back: { href: NAV_ROUTES.leads.href, label: NAV_ROUTES.leads.label } }}
	noun="the import"
/>
