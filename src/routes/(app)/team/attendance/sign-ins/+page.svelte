<script lang="ts">
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { SignInList } from '#lib/features/attendance/attendance-screens.ts';
</script>

<svelte:head>
	<title>Sign-ins · Team · LeadKart</title>
</svelte:head>

<PageHeader title="Sign-ins" />
<SignInList />
