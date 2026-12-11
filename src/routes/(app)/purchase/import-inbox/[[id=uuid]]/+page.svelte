<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { PURCHASE_NAV_LABEL, purchaseViews } from '#lib/features/purchase/views.ts';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportInbox } from '#lib/features/imports/lazy.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<LazyPage
	load={loadImportInbox}
	props={{
		app: 'purchase',
		id: params.id,
		views: {
			items: purchaseViews(session.capabilities, session.inTenantContext),
			label: PURCHASE_NAV_LABEL
		}
	}}
	noun="the Import inbox"
/>
