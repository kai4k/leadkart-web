<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { Icon } from '#lib/icons/index.ts';
	import { cn } from '#lib/utils/cn.ts';

	/**
	 * AuthCard: the sheet every signed-out screen is on (the Split desk's right side): an opaque sheet on the
	 * wallpaper, content centred in it, the one link row under the content and an optional line at the foot. No glass
	 * and no entrance animation: nothing moves, so there is no blur to budget on these pages.
	 *
	 * API:
	 *   - title       the page's one `<h1>`
	 *   - subtitle    one quiet line under it
	 *   - icon        a lucide icon: the screen is a state (a sent link, a suspended account), so the header is
	 *                 centred with the icon on a round tile; without one the header is left-aligned (sign-in)
	 *   - tone        `danger` tints the icon tile (a suspension); default is neutral
	 *   - children    required; the form or the words
	 *   - footer      the one link row under the content ("Back to sign in"): same place on every auth screen
	 *   - note        a quiet line at the foot of the sheet ("Trouble signing in? Ask your company's admin.")
	 *   - class       append-only token classes for caller overrides
	 *   - layoutClass content layout (default `stack` with the fit gap: it follows the available block size)
	 */

	type Props = {
		class?: string;
		/** Override the default content layout (a `stack` whose gap is the fit token). */
		layoutClass?: string;
		title: string;
		subtitle?: string;
		icon?: Component<{ class?: string }>;
		tone?: 'neutral' | 'danger';
		note?: string;
		footer?: Snippet;
		children: Snippet;
	};

	let {
		class: className = '',
		layoutClass = 'stack [--stack-gap:var(--space-fit-md)]',
		title,
		subtitle,
		icon,
		tone = 'neutral',
		note,
		footer,
		children
	}: Props = $props();
</script>

<section
	class={cn(
		'lk-auth-card material-sheet rounded-sheet flex flex-1 flex-col gap-(--space-fit-md) px-[clamp(1.25rem,3.5vw,2.5rem)] py-(--space-fit-lg)',
		className
	)}
>
	<div class={cn('m-auto w-full max-w-[min(26rem,100%)]', layoutClass)}>
		<header class={cn('stack stack-tight', icon ? 'items-center text-center' : 'text-start')}>
			{#if icon}
				<span
					data-tone={tone}
					class={cn(
						'mb-1 inline-grid size-[clamp(2.5rem,6svh,3.5rem)] shrink-0 place-items-center rounded-full',
						tone === 'danger'
							? 'bg-destructive-soft text-destructive'
							: 'bg-tray text-muted-foreground'
					)}
				>
					<Icon {icon} size="lg" />
				</span>
			{/if}
			<h1 class="h2 text-foreground">{title}</h1>
			{#if subtitle}<p class="body-sm text-muted-foreground">{subtitle}</p>{/if}
		</header>
		{@render children()}
		{#if footer}
			<p class="caption text-muted-foreground text-center empty:hidden">{@render footer()}</p>
		{/if}
	</div>
	{#if note}<p class="text-muted-foreground text-meta text-center">{note}</p>{/if}
</section>
