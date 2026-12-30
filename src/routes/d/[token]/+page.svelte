<script lang="ts">
	import { PrintSheetView } from '#lib/features/documents/documents-screens.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<PrintSheetView data={data.document} firstCopyOnly />
