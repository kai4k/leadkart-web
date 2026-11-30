<script lang="ts">
	import { PaymentsApp } from '#lib/features/payments/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PaymentsApp view={params.view} id={params.id} />
