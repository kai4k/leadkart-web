<script lang="ts">
	import { plainTitle } from '#lib/utils/page-title.ts';
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportWizard } from '#lib/features/imports/lazy.ts';
	import { loadTeamImport } from '#lib/features/users/lazy.ts';
	import type { LayoutData } from '../../$types';

	let { data }: { data: LayoutData } = $props();
</script>

<!-- the BFF sends every call of the import inside this company's scope; the tab names the company it writes into -->
<svelte:head>
	<title>Import team · {plainTitle(data.tenant.display_name)} · LeadKart</title>
</svelte:head>

<LazyPage
	load={() => loadTeamImport(loadImportWizard)}
	props={{ scope: 'operator', wizard: loadImportWizard }}
	noun="the team import"
/>
