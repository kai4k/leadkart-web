<script lang="ts">
	import { PaymentsApp } from '#lib/features/payments/app.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<PaymentsApp view={params.view} id={params.id} />
