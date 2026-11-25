import { resolve } from '$app/paths';
import { LogOut, Palette, User, type LucideIcon } from '#lib/icons/index.ts';
import type { ShellContext } from './shell-context.svelte.ts';
import { signOut } from './sign-out.ts';

/**
 * The account entries, listed ONCE: the user menu (desktop) and the tab bar's More sheet (phone) both render
 * these, so their icons, labels and targets cannot drift. An entry is a link (`href`) or an action (`run`);
 * `returnTo` is the control that gets focus back when what the action opens closes.
 */
interface AccountEntry {
	icon: LucideIcon;
	/** the i18n key of the visible label */
	labelKey: string;
	danger?: boolean;
}
interface LinkEntry extends AccountEntry {
	href: () => ReturnType<typeof resolve>;
}
interface ActionEntry extends AccountEntry {
	run: (shell: ShellContext, returnTo: HTMLElement | null) => void;
}

export const ACCOUNT_ENTRIES: {
	account: LinkEntry;
	lookAndFeel: ActionEntry;
	signOut: ActionEntry;
} = {
	account: {
		icon: User,
		labelKey: 'shell.userMenu.account',
		href: () => resolve('settings/account/security')
	},
	lookAndFeel: {
		icon: Palette,
		labelKey: 'shell.userMenu.lookAndFeel',
		run: (shell, returnTo) => shell.setLookAndFeelOpen(true, returnTo)
	},
	signOut: {
		icon: LogOut,
		labelKey: 'shell.userMenu.signOut',
		danger: true,
		run: () => void signOut()
	}
};
