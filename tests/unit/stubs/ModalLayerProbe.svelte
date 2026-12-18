<script lang="ts">
	import { modalLayer, provideModalLayer } from '#lib/components/ui/modal-layer.svelte.ts';

	let { initial = false }: { initial?: boolean } = $props();
	let open = $state(initial);
	export function set(value: boolean) {
		open = value;
	}
	provideModalLayer(() => open);
	const layer = modalLayer();
</script>

<span data-testid="layer">{layer?.generation}:{layer?.ready}</span>
