<script lang="ts">
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { DayRegisterPanel } from '#lib/features/attendance/attendance-screens.ts';
</script>

<svelte:head>
	<title>Day register · Team · LeadKart</title>
</svelte:head>

<PageHeader title="Day register" />
<DayRegisterPanel />
