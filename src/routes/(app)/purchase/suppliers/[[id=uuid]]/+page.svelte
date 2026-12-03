<script lang="ts">
	import { PurchaseApp } from '#lib/features/purchase/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PurchaseApp section="suppliers" id={params.id} />
