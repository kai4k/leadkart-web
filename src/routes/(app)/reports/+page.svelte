<script lang="ts">
	import { ReportCatalogue } from '#lib/features/reports/reports-screens.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ReportCatalogue caps={data.capabilities} inTenantContext={data.inTenantContext} />
