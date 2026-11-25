<script lang="ts">
	/**
	 * ActionFooter: the one footer of a pane, a form, a dialog or a sheet (spec 7.2). The main action and the
	 * secondary one beside it sit here, never floating over content: it is a block at the end of the flow.
	 * `align="end"` pushes the buttons to the end edge; `between` spreads them (a destructive action at the
	 * start, the main one at the end). Below 40rem the buttons stack, full width, for a thumb.
	 *
	 * The `.form-footer` class (styles/layout.css) is the layout, so `check-form-submit-canon` and this one
	 * component agree on what the canon is.
	 */
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils/cn.ts';

	type Props = HTMLAttributes<HTMLDivElement> & {
		align?: 'end' | 'between';
	};
	let { align = 'end', class: className, children, ...rest }: Props = $props();
</script>

<div {...rest} data-slot="action-footer" data-align={align} class={cn('form-footer', className)}>
	{@render children?.()}
</div>
