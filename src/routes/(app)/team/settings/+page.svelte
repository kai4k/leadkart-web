<script lang="ts">
	import { LeaveTypesPanel } from '#lib/features/leave/leave-screens.ts';
	import { WorkdayRulesPanel } from '#lib/features/workday/workday-screens.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
</script>

<svelte:head><title>Workday rules · Team · LeadKart</title></svelte:head>

<PageHeader title="Workday rules" />
<WorkdayRulesPanel />
<LeaveTypesPanel />
