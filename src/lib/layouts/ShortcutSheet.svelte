<script lang="ts">
	/**
	 * The keyboard shortcuts, one dialog (milk, like every dialog): the `g` chords for the apps the viewer
	 * has in the dock (never one they cannot open), then the shortcuts that work anywhere. The Dock opens
	 * it with `?` and owns the chords this lists; the list reads the same chord map, so the two never drift.
	 */
	import { _ } from 'svelte-i18n';
	import { Dialog } from '#lib/components/ui/index.ts';
	import type { App } from '#lib/config/nav.ts';
	import { chordKeyOf } from './dock-keys.ts';

	let {
		open = $bindable(false),
		onOpenChange,
		apps
	}: { open?: boolean; onOpenChange?: (open: boolean) => void; apps: readonly App[] } = $props();

	const chords = $derived(
		apps.flatMap((app) => {
			const key = chordKeyOf(app.key);
			return key ? [{ app, key }] : [];
		})
	);
	// the search shortcut is Cmd on a Mac, Ctrl elsewhere (the sheet only renders in the browser, when opened)
	const mod =
		typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.userAgent) ? '⌘' : 'Ctrl';
	const KEY =
		'material-clay-sm inline-grid min-w-6 place-items-center rounded-md px-1.5 text-xs font-semibold';
</script>

{#snippet keys(list: string[])}
	<span class="inline-flex items-center gap-1">
		{#each list as k, i (i)}
			{#if i > 0}<span class="text-muted-foreground text-xs">
					{$_('shell.shortcuts.then')}
				</span>{/if}
			<kbd class={KEY}>{k}</kbd>
		{/each}
	</span>
{/snippet}

<Dialog.Root bind:open {onOpenChange}>
	<Dialog.Content title={$_('shell.shortcuts.title')} size="sm">
		<Dialog.Body class="stack">
			<section aria-labelledby="shortcuts-go" class="stack stack-tight">
				<h3 id="shortcuts-go" class="text-sm font-semibold">{$_('shell.shortcuts.goTo')}</h3>
				<ul class="stack stack-tight">
					{#each chords as { app, key } (app.key)}
						<li class="flex items-center justify-between gap-4 text-sm">
							<span>{app.label}</span>
							{@render keys(['G', key.toUpperCase()])}
						</li>
					{/each}
				</ul>
			</section>
			<section aria-labelledby="shortcuts-any" class="stack stack-tight">
				<h3 id="shortcuts-any" class="text-sm font-semibold">{$_('shell.shortcuts.anywhere')}</h3>
				<ul class="stack stack-tight">
					<li class="flex items-center justify-between gap-4 text-sm">
						<span>{$_('shell.shortcuts.search')}</span>
						<span class="inline-flex items-center gap-1">
							<kbd class={KEY}>{mod}</kbd><kbd class={KEY}>K</kbd>
						</span>
					</li>
					<li class="flex items-center justify-between gap-4 text-sm">
						<span>{$_('shell.shortcuts.dockMove')}</span>
						<span class="inline-flex items-center gap-1">
							<kbd class={KEY}>←</kbd><kbd class={KEY}>→</kbd><kbd class={KEY}>↑</kbd><kbd
								class={KEY}
							>
								↓
							</kbd>
						</span>
					</li>
					<li class="flex items-center justify-between gap-4 text-sm">
						<span>{$_('shell.shortcuts.dockEnds')}</span>
						<span class="inline-flex items-center gap-1">
							<kbd class={KEY}>Home</kbd><kbd class={KEY}>End</kbd>
						</span>
					</li>
					<li class="flex items-center justify-between gap-4 text-sm">
						<span>{$_('shell.shortcuts.help')}</span>
						<kbd class={KEY}>?</kbd>
					</li>
				</ul>
			</section>
		</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
