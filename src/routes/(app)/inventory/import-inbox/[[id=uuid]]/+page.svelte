<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { STOCK_NAV_LABEL, stockViews } from '#lib/features/inventory/views.ts';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportInbox } from '#lib/features/imports/lazy.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<LazyPage
	load={loadImportInbox}
	props={{
		app: 'stock',
		id: params.id,
		views: {
			items: stockViews(session.capabilities, session.inTenantContext),
			label: STOCK_NAV_LABEL
		}
	}}
	noun="the Import inbox"
/>
