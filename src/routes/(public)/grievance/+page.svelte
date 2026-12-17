<script lang="ts">
	import { LEGAL_DOCUMENTS, LegalDocument } from '#lib/features/legal/index.ts';

	const document = LEGAL_DOCUMENTS.grievance;
</script>

<svelte:head>
	<title>{document.title} · LeadKart</title>
</svelte:head>

<LegalDocument {document} />
