<script lang="ts">
	import { OrdersApp } from '#lib/features/orders/app.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
</script>

<OrdersApp kind={params.kind} id={params.id} />
