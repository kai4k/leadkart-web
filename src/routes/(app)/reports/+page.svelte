<script lang="ts">
	import { ReportCatalogue } from '#lib/features/reports/app.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ReportCatalogue caps={data.capabilities} inTenantContext={data.inTenantContext} />
