<script lang="ts">
	/** The leads workbook: `BookImport` over `LEADS_BOOK` (its Leads, then its Follow-ups; Team names the owners). */
	import BookImport from '../components/BookImport.svelte';
	import type { WorkbookKindKey } from '../workbook/workbook-sheets.ts';
	import { LEADS_BOOK } from './leads-book-layout.ts';

	type Props = { may: readonly WorkbookKindKey[]; back: { href: string; label: string } };
	let { may, back }: Props = $props();
</script>

<BookImport {may} {back} spec={LEADS_BOOK} />
