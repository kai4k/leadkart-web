<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { STOCK_NAV_LABEL, stockViews } from '#lib/features/inventory/views.ts';
	import ImportInboxRoute from '../../../ImportInboxRoute.svelte';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<ImportInboxRoute
	app="stock"
	id={params.id}
	views={{
		items: stockViews(session.capabilities, session.inTenantContext),
		label: STOCK_NAV_LABEL
	}}
/>
