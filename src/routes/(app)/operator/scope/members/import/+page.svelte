<script lang="ts">
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { plainTitle } from '#lib/utils/page-title.ts';
	import { importWizard, teamImportPage } from '../../../../team-import.ts';
	import type { LayoutData } from '../../$types';

	let { data }: { data: LayoutData } = $props();
</script>

<!-- the BFF sends every call of the import inside this company's scope; the tab names the company it writes into -->
<svelte:head>
	<title>Import team · {plainTitle(data.tenant.display_name)} · LeadKart</title>
</svelte:head>

<LazyComponent load={teamImportPage} props={{ scope: 'operator', wizard: importWizard }} />
