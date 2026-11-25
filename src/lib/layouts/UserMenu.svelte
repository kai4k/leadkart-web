<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { LogOut, User, Icon } from '#lib/icons/index.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Avatar, Dropdown } from '#lib/components/ui/index.ts';
	import { initials } from '#lib/utils/person-name.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { getPreferences, type Preferences } from '#lib/features/preferences/index.ts';
	import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';

	/**
	 * UserMenu: the user pill (monogram + first name) and its menu. Composes the `Dropdown` primitive
	 * (bits-ui DropdownMenu): focus management, outside-click, Escape, portal and ARIA menu semantics
	 * come from it; this file owns the content and the pill look. The quick settings are the two most
	 * changed preferences, palette and dock position, bound to the preferences store; the rest of
	 * "look and feel" arrives with the settings panel (Task 17), so no placeholder entry yet.
	 */

	const prefs = getPreferences();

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

	async function handleSignOut() {
		// unsaved input is asked about ONCE, before the request; declining changes nothing. After a yes the sign-out
		// releases every guard itself (it is never blocked again), and a security reset never asks (confirmLeave is silent).
		if (!confirmLeave()) return;
		try {
			await session.logout();
		} catch {
			/* ignore — BFF clears cookies regardless; navigate anyway */
			await goto(resolve('signin'));
		}
	}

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
		<Dropdown.Item>
			{#snippet child({ props })}
				<a {...props} href={resolve('settings/account/security')}>
					<Icon icon={User} size="sm" />
					{$_('shell.userMenu.account')}
				</a>
			{/snippet}
		</Dropdown.Item>

		<Dropdown.Separator />
		<!-- a Group + GroupHeading names the radio group for assistive tech (a bare Label does not) -->
		<Dropdown.Group>
			<Dropdown.GroupHeading>{$_('customizer.palette.title')}</Dropdown.GroupHeading>
			<Dropdown.RadioGroup
				value={prefs.palette}
				onValueChange={(v) => prefs.set({ palette: v as Preferences['palette'] })}
			>
				{#each PALETTES as p (p.value)}
					<Dropdown.RadioItem value={p.value}>{$_(p.label)}</Dropdown.RadioItem>
				{/each}
			</Dropdown.RadioGroup>
		</Dropdown.Group>

		<Dropdown.Group>
			<Dropdown.GroupHeading>{$_('customizer.dock.title')}</Dropdown.GroupHeading>
			<Dropdown.RadioGroup
				value={prefs.dock}
				onValueChange={(v) => prefs.set({ dock: v as Preferences['dock'] })}
			>
				{#each DOCKS as d (d.value)}
					<Dropdown.RadioItem value={d.value}>{$_(d.label)}</Dropdown.RadioItem>
				{/each}
			</Dropdown.RadioGroup>
		</Dropdown.Group>

		<Dropdown.Separator />
		<Dropdown.Item variant="danger" onSelect={handleSignOut}>
			<Icon icon={LogOut} size="sm" />
			{$_('shell.userMenu.signOut')}
		</Dropdown.Item>
	</Dropdown.Menu>
</Dropdown.Root>
