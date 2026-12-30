<script lang="ts">
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { MonthRegisterPanel } from '#lib/features/attendance/attendance-screens.ts';
</script>

<svelte:head>
	<title>Attendance · Team · LeadKart</title>
</svelte:head>

<PageHeader title="Attendance" />
<MonthRegisterPanel />
