<script lang="ts">
	import { page } from '$app/state';
	import { OrdersApp } from '#lib/features/orders/index.ts';
</script>

<OrdersApp kind={page.params.kind === 'quotations' ? 'quotations' : 'orders'} id={page.params.id} />
