<script lang="ts">
	import { session } from '#lib/features/auth/index.ts';
	import { LEADS_NAV_LABEL, leadSectionViews } from '#lib/features/leads/views.ts';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportInbox } from '#lib/features/imports/lazy.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<LazyPage
	load={loadImportInbox}
	props={{
		app: 'leads',
		id: params.id,
		views: {
			items: leadSectionViews(session.canAny, session.capabilities, session.inTenantContext),
			label: LEADS_NAV_LABEL
		}
	}}
	noun="the Import inbox"
/>
