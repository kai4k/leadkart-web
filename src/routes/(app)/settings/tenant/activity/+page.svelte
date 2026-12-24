<script lang="ts">
	import { ActivityFeed } from '#lib/features/audit/index.ts';
	import type { PageData } from './$types';

	/**
	 * The company's own activity: who did what, filterable by person and date. Go serves the feed to a caller holding
	 * `identity.tenants.view_audit` (or `tenant.admin`), so this section has its own nav entry: the tab and the route
	 * guard read it. Rows written under a LeadKart support session read "LeadKart support".
	 */
	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Activity · Tenant Settings · LeadKart</title></svelte:head>

<ActivityFeed tenantId={data.tenant.id} />
