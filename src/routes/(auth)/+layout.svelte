<script lang="ts">
	import AuthShell from '#lib/layouts/AuthShell.svelte';
	import NavProgressBar from '#lib/layouts/NavProgressBar.svelte';
	import ReloadNotice from '#lib/layouts/ReloadNotice.svelte';

	import { onMount } from 'svelte';
	import { clearUserBrowserState } from '#lib/api/query-client.ts';

	let { children } = $props();

	// Every arrival at an auth page means no session, or one about to change
	// company (the company picker's switch mode), or a new one about to start:
	// the previous user's (or company's) cached queries, offline pages and data
	// must go, including when the session was ended by a server redirect.
	onMount(() => {
		clearUserBrowserState();
	});
</script>

<NavProgressBar />
<ReloadNotice />
<AuthShell>
	{@render children()}
</AuthShell>
