<script lang="ts">
	import { ScopeMarketplace } from '#lib/features/operator/supply/operator-supply-screens.ts';
	import { plainTitle } from '#lib/utils/page-title.ts';
	import ScopeSection from '../ScopeSection.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Marketplace · {plainTitle(data.tenant.display_name)} · LeadKart</title>
</svelte:head>

<ScopeSection>
	<ScopeMarketplace tenantId={data.tenant.id} />
</ScopeSection>
