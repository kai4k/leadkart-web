<script lang="ts">
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { LeaveBalancesPanel } from '#lib/features/leave/leave-screens.ts';
</script>

<svelte:head>
	<title>Leave balances · Team · LeadKart</title>
</svelte:head>

<PageHeader title="Leave balances" />
<LeaveBalancesPanel />
