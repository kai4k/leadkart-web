<script lang="ts">
	/**
	 * WorkbookImport: the import page of one workbook sheet (suppliers, medicines, batches, customers, open bills): the
	 * kind built from its v1 sheet (`workbookImportKind`) in the import wizard, its back link to the app's list, and,
	 * in an app that imports two kinds, the two pages side by side in the header. Done links the rows still to fix to
	 * the Import inbox of the app that owns their kind and the records Go took incomplete to Complete your data.
	 */
	import { session } from '#lib/features/auth/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { KIND_PERMISSION } from '../inbox/permissions.ts';
	import { workbookImportKind } from '../workbook/workbook-kind.ts';
	import { WORKBOOK_PAGES, appImportPages } from '../workbook/workbook-pages.ts';
	import type { V1SheetKey } from '../workbook/workbook-sheets.ts';
	import { creditImportsOf } from '../workbook/workbook-land.ts';
	import ImportCredits from './ImportCredits.svelte';
	import ImportWizard from './ImportWizard.svelte';

	let { kind: key }: { kind: V1SheetKey } = $props();

	// a row of a kind the person may not import is to fix here, not sent (Go would refuse it)
	const kind = $derived(workbookImportKind(key, (of) => session.can(KIND_PERMISSION[of])));
	const page = $derived(WORKBOOK_PAGES[key]);
	const pages = $derived(appImportPages(key).map(({ href, label }) => ({ href, label })));
</script>

{#snippet actions()}
	<!-- the nav reads its own width (a size container), so the header gives it the room two segments take -->
	<div class="w-(--size-header-nav) max-w-full">
		<SectionNav items={pages} label={page.app.label} />
	</div>
{/snippet}

{#snippet creditLinks({ importId }: { importId: string })}
	<div class="flex flex-wrap gap-(--space-fit-sm)">
		<ImportCredits imports={creditImportsOf(key, importId)} />
	</div>
{/snippet}

<ImportWizard
	{kind}
	back={page.back}
	actions={pages.length > 1 ? actions : undefined}
	afterLinks={creditLinks}
/>
