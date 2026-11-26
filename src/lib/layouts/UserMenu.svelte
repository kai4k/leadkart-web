<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Icon } from '#lib/icons/index.ts';
	import { Avatar, Dropdown } from '#lib/components/ui/index.ts';
	import { initials } from '#lib/utils/person-name.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { getPreferences, type Preferences } from '#lib/features/preferences/index.ts';
	import { getShellContext } from './shell-context.svelte.ts';
	import { ACCOUNT_ENTRIES } from './account-entries.ts';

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

	/** The email's local part: "ravi.kumar@acme.test" -> "ravi.kumar". */
	const local = $derived(session.principal?.email?.split('@')[0] ?? '');
	/** Initials from it: "ravi@acme.test" -> "R", "ravi.kumar@acme.test" -> "RK". */
	const monogram = $derived(initials(local.split(/[._-]+/).join(' ')));
	/** What the pill says: the first name-ish word, capitalised. */
	const firstName = $derived.by(() => {
		const word = local.split(/[._-]+/)[0] ?? '';
		return word.charAt(0).toUpperCase() + word.slice(1);
	});
</script>

<Dropdown.Root>
	<Dropdown.Trigger
		bind:ref={pill}
		class="material-clay-sm text-foreground focus-visible:ring-ring inline-flex h-11 items-center gap-2 rounded-full ps-1 pe-1 text-sm font-semibold outline-none focus-visible:ring-2 @min-[1000px]/bar:pe-4"
		aria-label={$_('shell.userMenu.label')}
	>
		<Avatar initials={monogram} size="sm" class="size-9" />
		<span class="hidden @min-[1000px]/bar:inline">{firstName}</span>
	</Dropdown.Trigger>
	<Dropdown.Menu align="end" class="w-64">
		<div class="border-border mb-1 border-b px-3 py-2.5">
			<p class="text-muted-foreground text-xs">{$_('shell.userMenu.signedInAs')}</p>
			<p class="truncate text-sm font-medium">{session.principal?.email ?? '—'}</p>
		</div>

		<!-- a real link: open-in-new-tab works, and the leave guard sees a `link` navigation -->
		<Dropdown.Item variant={ACCOUNT_ENTRIES.account.danger ? 'danger' : 'default'}>
			{#snippet child({ props })}
				<a {...props} href={ACCOUNT_ENTRIES.account.href()}>
					<Icon icon={ACCOUNT_ENTRIES.account.icon} size="sm" />
					{$_(ACCOUNT_ENTRIES.account.labelKey)}
				</a>
			{/snippet}
		</Dropdown.Item>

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

		<Dropdown.Item
			variant={ACCOUNT_ENTRIES.lookAndFeel.danger ? 'danger' : 'default'}
			onSelect={() => ACCOUNT_ENTRIES.lookAndFeel.run(shell, pill)}
		>
			<Icon icon={ACCOUNT_ENTRIES.lookAndFeel.icon} size="sm" />
			{$_(ACCOUNT_ENTRIES.lookAndFeel.labelKey)}
		</Dropdown.Item>

		<Dropdown.Separator />
		<Dropdown.Item
			variant={ACCOUNT_ENTRIES.signOut.danger ? 'danger' : 'default'}
			onSelect={() => ACCOUNT_ENTRIES.signOut.run(shell, pill)}
		>
			<Icon icon={ACCOUNT_ENTRIES.signOut.icon} size="sm" />
			{$_(ACCOUNT_ENTRIES.signOut.labelKey)}
		</Dropdown.Item>
	</Dropdown.Menu>
</Dropdown.Root>
