<script lang="ts">
	import { _ } from 'svelte-i18n';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils/cn.ts';

	type Props = HTMLAttributes<HTMLSpanElement> & {
		/** `md` is an icon of `--icon-sm` (1rem), `lg` sits in a large button (1.125rem) */
		size?: 'md' | 'lg';
	};
	let { size = 'md', class: className = '', ...rest }: Props = $props();
</script>

<span
	role="status"
	aria-label={$_('common.loading')}
	class={cn(
		'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
		size === 'lg' ? 'size-4.5' : 'size-(--icon-sm)',
		className
	)}
	{...rest}
></span>
