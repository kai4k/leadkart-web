<script lang="ts">
	/**
	 * Footer: Domiex markup (a bordered row of fixed height, muted text). It is not fixed: it sits at
	 * the end of the screen's column (`margin-top: auto` pushes it down on a short page), so it never
	 * overlaps a long one. The row is as wide as the page (`--shell-content-max`): the copyright, then the legal links
	 * (on a phone, one under the other), without Contact support: the account menu has it.
	 */
	import { _ } from 'svelte-i18n';

	import { currentYear } from '#lib/utils/format.ts';
	import LegalLinks from './LegalLinks.svelte';

	// UTC, not the machine's zone: the server renders this and the browser hydrates it.
	const year = currentYear();
</script>

<div class="mx-auto mt-auto w-full max-w-(--shell-content-max) print:hidden">
	<footer
		class="border-border text-muted-foreground phone:h-auto phone:flex-col phone:items-start phone:gap-1 phone:py-(--space-fit-sm) flex h-(--shell-footer-height) items-center justify-between gap-4 border-t text-sm"
		aria-label={$_('shell.footer.label')}
	>
		<span>{$_('shell.footer.copyright', { values: { year } })}</span>
		<LegalLinks />
	</footer>
</div>
