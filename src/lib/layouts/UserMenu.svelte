<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Icon } from '#lib/icons/index.ts';
	import { Avatar, Dropdown } from '#lib/components/ui/index.ts';
	import { emailFirstName, initials } from '#lib/utils/person-name.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { getPreferences, type Preferences } from '#lib/features/preferences/index.ts';
	import { getShellContext } from './shell-context.svelte.ts';
	import { visibleAccountEntries, isLinkEntry, type AccountEntry } from './account-entries.ts';

	/**
	 * UserMenu: the user pill (monogram + first name) and its menu. Composes the `Dropdown` primitive
	 * (bits-ui DropdownMenu): focus management, outside-click, Escape, portal and ARIA menu semantics
	 * come from it; this file owns the content and the pill look. The quick settings are the two most
	 * changed preferences, palette and dock position, bound to the preferences store; "Look and feel..."
	 * opens the full panel (a dialog AppShell mounts, asked for through the shell context).
	 */

	const prefs = getPreferences();
	const shell = getShellContext();
	// the pill gets focus back when the Look and feel dialog closes (the menu item that opened it is gone by then)
	let pill = $state<HTMLElement | null>(null);

	// the labels are the customizer's own, so the two places never disagree
	const PALETTES = [
		{ value: 'iris', label: 'customizer.palette.iris' },
		{ value: 'ocean', label: 'customizer.palette.ocean' },
		{ value: 'coral', label: 'customizer.palette.coral' },
		{ value: 'emerald', label: 'customizer.palette.emerald' }
	] as const;
	const DOCKS = [
		{ value: 'bottom', label: 'customizer.dock.bottom' },
		{ value: 'side', label: 'customizer.dock.side' }
	] as const;
	// the entries read in list order: the links sit above the quick settings, the actions below them
	const entries = $derived(visibleAccountEntries(session.capabilities));
	const LINKS = $derived(entries.filter(isLinkEntry));
	const ACTIONS = $derived(entries.filter((entry) => !isLinkEntry(entry)));

	/** The email's local part: "ravi.kumar@acme.test" -> "ravi.kumar". */
	const local = $derived(session.principal?.email?.split('@')[0] ?? '');
	/** Initials from it: "ravi@acme.test" -> "R", "ravi.kumar@acme.test" -> "RK". */
	const monogram = $derived(initials(local.split(/[._-]+/).join(' ')));
	/** What the pill says: the first name-ish word, capitalised. */
	const firstName = $derived(emailFirstName(session.principal?.email));
	/** The pill's name starts with what it shows, the monogram and the first name (WCAG 2.5.3, label in name). */
	const pillLabel = $derived(
		$_('shell.userMenu.trigger', {
			values: { who: [monogram, firstName].filter(Boolean).join(' ') }
		})
	);
</script>

{#snippet account(entry: AccountEntry)}
	{@const variant = entry.danger ? 'danger' : 'default'}
	{#if isLinkEntry(entry)}
		<!-- a real link: open-in-new-tab works, and the leave guard sees a `link` navigation -->
		<Dropdown.Item {variant}>
			{#snippet child({ props })}
				<!-- lint-allow navigation-without-resolve -- the account entry resolves its own href -->
				<a {...props} href={entry.href()}>
					<Icon icon={entry.icon} size="sm" />
					{$_(entry.labelKey)}
				</a>
			{/snippet}
		</Dropdown.Item>
	{:else}
		<Dropdown.Item {variant} onSelect={() => entry.run(shell, pill)}>
			<Icon icon={entry.icon} size="sm" />
			{$_(entry.labelKey)}
		</Dropdown.Item>
	{/if}
{/snippet}

<Dropdown.Root>
	<Dropdown.Trigger
		bind:ref={pill}
		class="material-clay-sm text-foreground focus-visible:ring-ring @min-bar-lg/bar:pe-4 inline-flex h-11 items-center gap-2 rounded-full ps-1 pe-1 text-sm font-semibold outline-none focus-visible:ring-2"
		aria-label={pillLabel}
	>
		<Avatar initials={monogram} size="sm" class="size-9" />
		<span class="@min-bar-lg/bar:inline hidden">{firstName}</span>
	</Dropdown.Trigger>
	<Dropdown.Menu align="end" class="w-64">
		<div class="border-border mb-1 border-b px-3 py-2.5">
			<p class="text-muted-foreground text-xs">{$_('shell.userMenu.signedInAs')}</p>
			<p class="truncate text-sm font-medium">{session.principal?.email ?? '—'}</p>
		</div>

		{#each LINKS as entry (entry.key)}
			{@render account(entry)}
		{/each}

		<Dropdown.Separator />
		<!-- the GroupHeading INSIDE the RadioGroup names that radio group for assistive tech (a bare Label does not) -->
		<Dropdown.RadioGroup
			value={prefs.palette}
			onValueChange={(v) => prefs.set({ palette: v as Preferences['palette'] })}
		>
			<Dropdown.GroupHeading>{$_('customizer.palette.title')}</Dropdown.GroupHeading>
			{#each PALETTES as p (p.value)}
				<Dropdown.RadioItem value={p.value}>{$_(p.label)}</Dropdown.RadioItem>
			{/each}
		</Dropdown.RadioGroup>

		<Dropdown.RadioGroup
			value={prefs.dock}
			onValueChange={(v) => prefs.set({ dock: v as Preferences['dock'] })}
		>
			<Dropdown.GroupHeading>{$_('customizer.dock.title')}</Dropdown.GroupHeading>
			{#each DOCKS as d (d.value)}
				<Dropdown.RadioItem value={d.value}>{$_(d.label)}</Dropdown.RadioItem>
			{/each}
		</Dropdown.RadioGroup>

		{#each ACTIONS as entry (entry.key)}
			<!-- a destructive entry is set apart from the rest -->
			{#if entry.danger}
				<Dropdown.Separator />
			{/if}
			{@render account(entry)}
		{/each}
	</Dropdown.Menu>
</Dropdown.Root>
