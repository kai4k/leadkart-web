<script lang="ts">
	import { InvoicesApp } from '#lib/features/invoices/invoices-screens.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<InvoicesApp id={params.id} />
