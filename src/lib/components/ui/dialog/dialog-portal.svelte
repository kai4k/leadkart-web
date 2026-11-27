<script lang="ts">
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import { modalLayer } from '../modal-layer.svelte.ts';

	let { ...restProps }: DialogPrimitive.PortalProps = $props();
	// Local edit (ui/CUSTOMIZATIONS.md): a fresh place at the end of <body> on every opening (open order on top)
	const layer = modalLayer();
</script>

{#key layer?.generation ?? 0}<DialogPrimitive.Portal {...restProps} />{/key}
