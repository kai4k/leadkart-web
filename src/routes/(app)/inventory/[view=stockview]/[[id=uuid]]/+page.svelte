<script lang="ts">
	import { page } from '$app/state';
	import { StockApp, STOCK_VIEWS, type StockView } from '#lib/features/inventory/index.ts';

	// the route matcher admits only the four view names
	const view = $derived(
		(STOCK_VIEWS.find((v) => v.id === page.params.view)?.id ?? 'medicines') satisfies StockView
	);
</script>

<StockApp {view} id={page.params.id} />
