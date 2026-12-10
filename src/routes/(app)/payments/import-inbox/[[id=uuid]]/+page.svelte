<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { PAYMENTS_NAV_LABEL, paymentViews } from '#lib/features/payments/views.ts';
	import ImportInboxRoute from '../../../ImportInboxRoute.svelte';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<ImportInboxRoute
	app="payments"
	id={params.id}
	views={{
		items: paymentViews(session.capabilities, session.inTenantContext),
		label: PAYMENTS_NAV_LABEL
	}}
/>
