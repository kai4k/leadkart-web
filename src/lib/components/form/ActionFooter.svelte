<script lang="ts">
	/**
	 * ActionFooter: the one footer of a pane, a form, a dialog or a sheet (spec 7.2). The main action and the
	 * secondary one beside it sit here, never floating over content: it is a block at the end of the flow.
	 * `align="end"` pushes the buttons to the end edge; `between` spreads them (a destructive action at the
	 * start, the main one at the end).
	 *
	 * `stack` is how the buttons stack on a narrow footer (rules in styles/layout.css, as `data-stack`):
	 * `column` (default) stacks, full width, below 40rem of the footer's own container, so it follows the pane
	 * it is in; `column-reverse` is a dialog's, the main action above the secondary one below 21rem of the footer's
	 * own container and a row from there up; `none` is a sheet's, one end-aligned row at every width.
	 *
	 * The `.form-footer` class is the layout, so `check-form-submit-canon` and this one component agree on
	 * what the canon is. The wrapper is the inline-size container the footer measures.
	 */
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils/cn.ts';

	type Props = HTMLAttributes<HTMLDivElement> & {
		align?: 'end' | 'between';
		stack?: 'column' | 'column-reverse' | 'none';
	};
	let { align = 'end', stack = 'column', class: className, children, ...rest }: Props = $props();
</script>

<div class="form-footer-frame">
	<div
		{...rest}
		data-slot="action-footer"
		data-align={align}
		data-stack={stack}
		class={cn('form-footer', className)}
	>
		{@render children?.()}
	</div>
</div>
