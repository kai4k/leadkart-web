<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { PAYMENTS_NAV_LABEL, paymentViews } from '#lib/features/payments/views.ts';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportInbox } from '#lib/features/imports/lazy.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<LazyPage
	load={loadImportInbox}
	props={{
		app: 'payments',
		id: params.id,
		views: {
			items: paymentViews(session.capabilities, session.inTenantContext),
			label: PAYMENTS_NAV_LABEL
		}
	}}
	noun="the Import inbox"
/>
