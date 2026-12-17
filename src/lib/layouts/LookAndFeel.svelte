<script lang="ts">
	/**
	 * Look and feel: one named radio group per axis of the `lk_ui` preferences (palette, mode, dock, hide the
	 * dock, density, transparency, single-key shortcuts), with a live preview tile on top, in a milk dialog. Every control writes
	 * ONE preference through the store, which sets the `<html data-*>` attribute at once and the cookie for
	 * the next server render; the page re-skins through static CSS, so nothing here injects a style or
	 * reloads. Groups come from `customizer-config.ts` (derived from the preference schema). Live changes
	 * are not announced: the page changing is the feedback, and the checked radio is what a screen reader
	 * reads. AppShell mounts it once; the user menu and the phone's More sheet ask for it through the shell
	 * context. (A Settings page can mount the same groups later.)
	 */
	import { _ } from 'svelte-i18n';
	import { Button, Dialog } from '#lib/components/ui/index.ts';
	import { focusOnClose } from '#lib/components/ui/overlay-focus.ts';
	import { Icon, RotateCcw } from '#lib/icons/index.ts';
	import * as RadioGroup from '#lib/components/ui/radio-group/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { getPreferences, type PreferenceKey } from '#lib/features/preferences/index.ts';
	import CustomizerTile from './CustomizerTile.svelte';
	import LookPreview from './LookPreview.svelte';
	import { CUSTOMIZER_GROUPS } from './customizer-config.ts';

	let {
		open = $bindable(false),
		onOpenChange,
		returnFocusTo = null
	}: {
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		/** Gets focus when the dialog closes: what asked for it (a menu item is gone by then). */
		returnFocusTo?: HTMLElement | null;
	} = $props();

	const prefs = getPreferences();

	function choose(key: PreferenceKey, value: string): void {
		// the store checks the value against the schema's enum
		prefs.set({ [key]: value });
	}
</script>

<Dialog.Root bind:open {onOpenChange}>
	<Dialog.Content
		title={$_('customizer.title')}
		size="lg"
		onCloseAutoFocus={focusOnClose(() => [returnFocusTo])}
	>
		<Dialog.Body>
			<div class="flex flex-col gap-8">
				<div class="flex flex-col gap-2">
					<p class="text-muted-foreground text-sm">{$_('customizer.description')}</p>
					<LookPreview />
				</div>
				{#each CUSTOMIZER_GROUPS as group (group.key)}
					{@const titleId = `look-${group.key}-title`}
					{@const hintId = `look-${group.key}-hint`}
					<fieldset class="m-0 min-w-0 border-0 p-0">
						<legend id={titleId} class="text-foreground mb-1 text-sm font-semibold">
							{$_(group.titleKey)}
						</legend>
						{#if group.hintKey}
							<p id={hintId} class="text-muted-foreground mb-3 text-sm">{$_(group.hintKey)}</p>
						{/if}
						<RadioGroup.Root
							value={prefs[group.key]}
							onValueChange={(v) => choose(group.key, v)}
							aria-labelledby={titleId}
							aria-describedby={group.hintKey ? hintId : undefined}
							class={cn(
								'mt-3 grid',
								group.kind === 'swatch'
									? 'grid-cols-4 gap-x-3 gap-y-5'
									: 'grid-cols-2 gap-5 md:grid-cols-3'
							)}
						>
							{#each group.options as option (option.value)}
								<CustomizerTile
									group={group.key}
									value={option.value}
									label={$_(option.labelKey)}
									kind={group.kind}
								/>
							{/each}
						</RadioGroup.Root>
					</fieldset>
				{/each}
			</div>
		</Dialog.Body>
		<Dialog.Footer>
			<Button variant="secondary" onclick={() => prefs.reset()}>
				<Icon icon={RotateCcw} size="sm" />
				{$_('customizer.reset')}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
