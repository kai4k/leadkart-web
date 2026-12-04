<script lang="ts">
	/**
	 * The brand side of the Split desk (lg and up): the lockup, one line on what LeadKart is and three proof points,
	 * on the wallpaper, with a quiet drawing under them. It sits in an `<aside aria-label>` (the frame provides it);
	 * the copy is plain paragraphs, not headings, so the page form owns the `<h1>`. Every proof point is a promise the
	 * product keeps; add one only when it is true and stays true.
	 */
	import { _ } from 'svelte-i18n';
	import { BrandIcon, BrandWordmark } from '#lib/components/ui/index.ts';
	import { History, Icon, ShieldCheck, Smartphone } from '#lib/icons/index.ts';
	import { currentYear } from '#lib/utils/format.ts';
	import AuthArt from './AuthArt.svelte';

	const year = currentYear();
	const PROOFS = [
		{ icon: ShieldCheck, key: 'dataInIndia' },
		{ icon: Smartphone, key: 'phoneAndDesk' },
		{ icon: History, key: 'changesLogged' }
	] as const;
</script>

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-md)">
	<div class="flex items-center gap-4">
		<BrandIcon class="size-(--size-fit-mark) shrink-0" />
		<BrandWordmark decorative class="text-foreground h-(--size-fit-wordmark)" />
	</div>

	<p
		class="text-foreground max-w-(--size-auth-headline) text-(length:--text-fit-headline) leading-tight font-bold tracking-tight"
	>
		{$_('auth.brand.headline')}
	</p>

	<ul class="m-0 flex list-none flex-col gap-(--space-fit-sm) p-0">
		{#each PROOFS as proof (proof.key)}
			<li class="text-foreground flex items-center gap-3 text-base">
				<Icon icon={proof.icon} size="md" class="text-muted-foreground shrink-0" />
				<span>{$_(`auth.brand.features.${proof.key}`)}</span>
			</li>
		{/each}
	</ul>

	<!-- the drawing takes what room is left (none on a short screen): it never sets the panel's height -->
	<div class="relative min-h-0 flex-1">
		<AuthArt />
	</div>

	<p class="text-muted-foreground text-meta">
		{$_('shell.footer.copyright', { values: { year } })}
	</p>
</div>
