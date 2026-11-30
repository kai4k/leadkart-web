<script lang="ts">
	import { LeadsApp } from '#lib/features/leads/index.ts';
	import { CustomerAccountTray } from '#lib/features/payments/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<!-- the customer's credit account sits on the lead (the tray reads it only for a caller who may read payments) -->
<LeadsApp view={params.view} id={params.id}>
	{#snippet credit(leadId)}<CustomerAccountTray {leadId} />{/snippet}
</LeadsApp>
