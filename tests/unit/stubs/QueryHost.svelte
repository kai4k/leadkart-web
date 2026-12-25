<script lang="ts">
	/** Mounts a component under a real QueryClient, for tests whose component reads or writes through TanStack Query. */
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import type { Component } from 'svelte';

	let { component: Subject, props = {} }: { component: Component<never>; props?: object } =
		$props();
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const Shown = $derived(Subject as unknown as Component<object>);
</script>

<QueryClientProvider {client}>
	<Shown {...props} />
</QueryClientProvider>
