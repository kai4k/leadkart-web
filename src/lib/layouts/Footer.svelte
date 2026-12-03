<script lang="ts">
	/**
	 * Footer: Domiex markup (a bordered row of fixed height, muted text). It is not fixed: it sits at
	 * the end of the screen's column (`margin-top: auto` pushes it down on a short page), so it never
	 * overlaps a long one. The row is as wide as the page (`--shell-content-max`).
	 */
	import { _ } from 'svelte-i18n';

	import { currentYear } from '#lib/utils/format.ts';

	// UTC, not the machine's zone: the server renders this and the browser hydrates it.
	const year = currentYear();
</script>

<div class="mx-auto mt-auto w-full max-w-(--shell-content-max) print:hidden">
	<footer
		class="border-border text-muted-foreground flex h-(--shell-footer-height) items-center border-t text-sm"
		aria-label={$_('shell.footer.label')}
	>
		{$_('shell.footer.copyright', { values: { year } })}
	</footer>
</div>
