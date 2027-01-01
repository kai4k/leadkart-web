<script lang="ts">
	/**
	 * LegalLinks: the one row of links to the legal pages (`(public)`): Privacy policy, Terms of service, Grievance
	 * officer, and the item an owner adds last (`support`: Contact support, LegalLinksWithSupport). The app footer
	 * renders it bare (the account menu has Contact support, and the footer is on every app route's first load); the
	 * sign-in shell and the legal pages' own layout render LegalLinksWithSupport. Shell chrome, so it lives here
	 * (layouts may not import a feature's components; the documents are in `features/legal`).
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { cn } from '#lib/utils/cn.ts';

	let {
		align = 'start',
		class: className = '',
		support
	}: { align?: 'start' | 'center'; class?: string; support?: Snippet } = $props();

	const justify = { start: 'justify-start', center: 'justify-center' } as const;

	const links = $derived([
		{ href: resolve('privacy'), label: $_('legal.links.privacy') },
		{ href: resolve('terms'), label: $_('legal.links.terms') },
		{ href: resolve('grievance'), label: $_('legal.links.grievance') }
	]);
</script>

<nav aria-label={$_('legal.links.label')} class={cn('text-meta', className)}>
	<ul class={cn('flex flex-wrap items-center gap-x-4 gap-y-1', justify[align])}>
		{#each links as link (link.href)}
			<li>
				<!-- lint-allow navigation-without-resolve -- the links are built with resolve() -->
				<a
					href={link.href}
					class="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
				>
					{link.label}
				</a>
			</li>
		{/each}
		{#if support}
			<li>{@render support()}</li>
		{/if}
	</ul>
</nav>
