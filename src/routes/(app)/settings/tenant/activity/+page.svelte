<script lang="ts">
	import { ActivityFeed } from '#lib/features/audit/index.ts';
	import type { PageData } from './$types';

	/**
	 * The company's own activity: who did what, filterable by person and date. Go serves the feed to a caller who may
	 * view the tenant (`identity.tenants.view`), the same permission as the rest of tenant settings, so the route guard
	 * of `/settings/tenant` is the gate. Rows written under a LeadKart support session read "LeadKart support".
	 */
	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Activity · Tenant Settings · LeadKart</title></svelte:head>

<ActivityFeed tenantId={data.tenant.id} />
