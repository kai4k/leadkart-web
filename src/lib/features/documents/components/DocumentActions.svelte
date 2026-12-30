<script lang="ts">
	/**
	 * The one Print / Share control of a printable record. Print is a plain link to the document's own page, so the
	 * browser opens it from the click itself (no popup blocker); saving as PDF is that page's print dialogue.
	 */
	import { page } from '$app/state';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Icon, Printer, Share2 } from '#lib/icons/index.ts';
	import type { DocumentRef } from '../types';
	import { documentHref } from '../view-models';

	type Props = {
		source: DocumentRef;
		/** What the document is, as it reads in the message: "Purchase order". */
		title: string;
		number: string;
		recipientPhone?: string | null;
		/** A link for someone outside; false for a document only the company uses (a deposit slip). */
		canShare: boolean;
	};

	let { source, title, number, recipientPhone, canShare }: Props = $props();

	const loadShareSheet = () => import('./ShareDocumentSheet.svelte');
	let sharing = $state(false);

	const data = $derived(
		page.data as { scopeContext?: string; tenantContext?: { displayName: string } | null }
	);
	const ctx = $derived(data.scopeContext ?? '');
	// known only while an operator works inside a company; the document's letterhead names the sender anyway
	const companyName = $derived(data.tenantContext?.displayName);
	const printHref = $derived(documentHref(source, ctx));
</script>

<div class="cluster" data-testid="document-actions">
	<Button variant="secondary" href={printHref} target="_blank" rel="noopener noreferrer">
		<Icon icon={Printer} size="xs" /> Print
	</Button>
	{#if canShare}
		<Button variant="secondary" onclick={() => (sharing = true)}>
			<Icon icon={Share2} size="xs" /> Share
		</Button>
	{/if}
</div>

{#if canShare}
	<LazyComponent
		load={loadShareSheet}
		when={sharing}
		onerror={() => (sharing = false)}
		props={{
			open: sharing,
			onOpenChange: (open: boolean) => (sharing = open),
			source,
			title,
			number,
			companyName,
			recipientPhone
		}}
	/>
{/if}
