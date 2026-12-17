<script lang="ts">
	/**
	 * LegalLinks: the one row of links to the legal pages (`(public)`): Privacy policy, Terms of service, Grievance
	 * officer, and Contact support when a channel is configured. The sign-in shell, the app footer and the legal pages' own layout render it. Shell chrome, so it lives
	 * here (layouts may not import a feature's components; the documents are in `features/legal`).
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { cn } from '#lib/utils/cn.ts';
	import ContactSupportLink from '#lib/components/feedback/ContactSupportLink.svelte';
	import { supportChannel } from '#lib/config/support.ts';

	// Contact support joins the row when a channel is configured (always, in production)
	const support = supportChannel() !== null;

	let { align = 'start', class: className = '' }: { align?: 'start' | 'center'; class?: string } =
		$props();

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
				<a
					href={link.href}
					class="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
				>
					{link.label}
				</a>
			</li>
		{/each}
		{#if support}
			<li>
				<ContactSupportLink class="text-muted-foreground hover:text-foreground" />
			</li>
		{/if}
	</ul>
</nav>
