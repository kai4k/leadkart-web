<script lang="ts" module>
	export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

	/** each size is its `--icon-*` token (tokens.css), as a class: an icon is never sized by a number (no px) */
	const SIZE_CLASS: Record<IconSize, string> = {
		xs: 'size-(--icon-xs)',
		sm: 'size-(--icon-sm)',
		md: 'size-(--icon-md)',
		lg: 'size-(--icon-lg)',
		xl: 'size-(--icon-xl)'
	};
</script>

<script lang="ts">
	import { cn } from '#lib/utils/cn.ts';

	/**
	 * Icon wrapper: sizes the underlying @lucide/svelte (or any) icon by the icon-size design tokens, as a class
	 * (CSS outranks the icon's own `width` / `height` attributes), so the size follows the token and never a number.
	 *
	 * The `icon` prop is typed `any` because @lucide/svelte's component
	 * type doesn't match Svelte 5's `Component` type cleanly (mixed
	 * legacy + runes export shape). The structural contract — accepts
	 * `class: string` + aria-* — IS upheld by every lucide icon and any
	 * future swap (heroicons-svelte, phosphor-svelte). Type-safety here
	 * would need a custom IconComponent type that doesn't add value over
	 * the structural guarantee.
	 */
	type Props = {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		icon: any;
		size?: IconSize;
		class?: string;
		label?: string;
	};

	let { icon: IconComponent, size = 'md', class: className = '', label }: Props = $props();

	const hidden = $derived(label ? undefined : 'true');
</script>

<IconComponent
	class={cn('shrink-0', SIZE_CLASS[size], className)}
	aria-label={label}
	aria-hidden={hidden}
/>
