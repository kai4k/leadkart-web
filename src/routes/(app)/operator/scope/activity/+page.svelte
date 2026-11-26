<script lang="ts">
	import { plainTitle } from '#lib/utils/page-title.ts';
	import { ActivityFeed } from '#lib/features/audit/index.ts';
	import type { LayoutData } from '../$types';

	let { data }: { data: LayoutData } = $props();
</script>

<svelte:head
	><title>Activity · {plainTitle(data.tenant.display_name)} · LeadKart</title></svelte:head
>

<ActivityFeed tenantId={data.tenant.id} />
