<script lang="ts">
	import { AlertDialog as AlertDialogPrimitive } from 'bits-ui';
	import { modalLayer } from '../modal-layer.svelte.ts';

	let { ...restProps }: AlertDialogPrimitive.PortalProps = $props();
	// Local edit (ui/CUSTOMIZATIONS.md): a fresh place at the end of <body> on every opening (open order on top)
	const layer = modalLayer();
</script>

{#key layer?.generation ?? 0}{#if layer?.ready ?? true}<AlertDialogPrimitive.Portal
			{...restProps}
		/>{/if}{/key}
