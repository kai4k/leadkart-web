<script lang="ts">
	/**
	 * Where an "export is ready / failed" notice opens. shortcut: under job work because ITC-04 is the only export Go
	 * makes and its state names no kind; a second kind needs a route of its own.
	 */
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { ExportStatus } from '#lib/features/purchase/app.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PageHeader title="ITC-04 export" />
<div class="stack p-4">
	{#key params.id}
		<ExportStatus id={params.id} />
	{/key}
</div>
