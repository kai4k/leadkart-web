<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { PURCHASE_NAV_LABEL, purchaseViews } from '#lib/features/purchase/views.ts';
	import ImportInboxRoute from '../../../ImportInboxRoute.svelte';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<ImportInboxRoute
	app="purchase"
	id={params.id}
	views={{
		items: purchaseViews(session.capabilities, session.inTenantContext),
		label: PURCHASE_NAV_LABEL
	}}
/>
