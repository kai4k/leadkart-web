<script lang="ts">
	import { PrintSheetView } from '#lib/features/documents/app.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<PrintSheetView data={data.document} firstCopyOnly />
