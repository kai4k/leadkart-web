<script lang="ts">
	/** What the company owed a supplier before LeadKart (an opening payable): the Payables list, with that record beside it. */
	import { PurchaseApp } from '#lib/features/purchase/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PurchaseApp section="payables" id={params.id} opening />
