<script lang="ts">
	/**
	 * WorkbookImport: the import page of one workbook sheet (suppliers, medicines, batches, customers, open bills): the
	 * kind built from its v1 sheet (`workbookImportKind`) in the import wizard, its back link to the app's list, and,
	 * in an app that imports two kinds, the two pages side by side in the header. Done links the rows still to fix to
	 * the app's Import inbox and the records Go took incomplete to Complete your data.
	 */
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { workbookImportKind } from '../workbook/kind.ts';
	import { WORKBOOK_PAGES, appImportPages } from '../workbook/pages.ts';
	import type { WorkbookSheetKey } from '../workbook/sheets.ts';
	import ImportWizard from './ImportWizard.svelte';

	let { kind: key }: { kind: WorkbookSheetKey } = $props();

	const kind = $derived(workbookImportKind(key));
	const page = $derived(WORKBOOK_PAGES[key]);
	const pages = $derived(appImportPages(key).map(({ href, label }) => ({ href, label })));
</script>

{#snippet actions()}
	<!-- the nav reads its own width (a size container), so the header gives it the room two segments take -->
	<div class="w-(--size-header-nav) max-w-full">
		<SectionNav items={pages} label={page.app.label} />
	</div>
{/snippet}

<ImportWizard {kind} back={page.back} actions={pages.length > 1 ? actions : undefined} />
