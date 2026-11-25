<script lang="ts">
	/**
	 * The card header. Plain, it stacks its children (title, description). With an `app`, an `icon` or an
	 * `action` it is the widget header (spec 7.2): an app pebble (xs) before the title block, the action after
	 * it. `app` colours the pebble and gives it that app's glyph; `icon` alone is a brand pebble with the glyph
	 * you pass. So a widget card is `Card.Root` + this header, with no component of its own.
	 */
	import type { Component, Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import AppPebble from '../AppPebble.svelte';
	import type { AppKey } from '#lib/config/nav.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { cn, type WithElementRef } from '#lib/utils/cn.ts';
	let {
		ref = $bindable(null),
		class: className,
		children,
		app,
		icon,
		action,
		...rest
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> & {
		app?: AppKey;
		/** a lucide icon (any Svelte component that takes a class) */
		icon?: Component<{ class?: string }>;
		action?: Snippet;
	} = $props();
	const glyph = $derived(icon ?? (app ? APP_ICONS[app] : undefined));
	const widget = $derived(app !== undefined || icon !== undefined || action !== undefined);
</script>

<div
	bind:this={ref}
	data-slot="card-header"
	class={cn(widget ? 'flex items-start gap-3' : 'flex flex-col gap-1.5', className)}
	{...rest}
>
	{#if widget}
		{#if app !== undefined || icon !== undefined}
			<AppPebble {app} icon={glyph} size="xs" />
		{/if}
		<div class="flex min-w-0 flex-1 flex-col gap-1.5">{@render children?.()}</div>
		{#if action}<div class="shrink-0">{@render action()}</div>{/if}
	{:else}
		{@render children?.()}
	{/if}
</div>
