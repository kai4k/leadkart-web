import { resolve } from '$app/paths';
import {
	ArrowLeftRight,
	LifeBuoy,
	LogOut,
	Palette,
	User,
	type LucideIcon
} from '#lib/icons/index.ts';
import { supportChannel } from '#lib/config/support-channel.ts';
import { offers } from '#lib/api/impersonation-offered-actions.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';
import type { ShellContext } from './shell-context.svelte.ts';
import { signOut } from './sign-out.ts';

/**
 * The account entries, listed ONCE and in the order they read: the user menu (desktop) and the tab bar's More sheet
 * (phone) both render this list by iteration, so their icons, labels, targets and danger styling cannot drift, and
 * a new entry is one object here. An entry is a link (`href`) or an action (`run`); `returnTo` is the control that
 * gets focus back when what the action opens closes.
 */
interface BaseEntry {
	key: string;
	icon: LucideIcon;
	/** the i18n key of the visible label */
	labelKey: string;
	/** reads as destructive: the menu's `danger` variant, the sheet's destructive ink */
	danger?: boolean;
	/** shown only when this holds for the caller's capabilities; absent = always */
	visible?: (caps: Capabilities | null) => boolean;
}
export interface LinkEntry extends BaseEntry {
	href: () => ReturnType<typeof resolve>;
}
export interface ActionEntry extends BaseEntry {
	run: (shell: ShellContext, returnTo: HTMLElement | null) => void;
}
export type AccountEntry = LinkEntry | ActionEntry;

export const isLinkEntry = (entry: AccountEntry): entry is LinkEntry => 'href' in entry;

export const ACCOUNT_ENTRIES: readonly AccountEntry[] = [
	{
		key: 'account',
		icon: User,
		labelKey: 'shell.userMenu.account',
		href: () => resolve('settings/account/security')
	},
	{
		key: 'switchCompany',
		icon: ArrowLeftRight,
		labelKey: 'shell.userMenu.switchCompany',
		href: () => resolve('/(auth)/choose-company'),
		// one company has nothing to switch to; an impersonation session acts as one company (Go refuses it the switch)
		visible: (caps) =>
			(caps?.companies.length ?? 0) > 1 && offers(caps, 'POST /v1/auth/company-switches')
	},
	{
		key: 'lookAndFeel',
		icon: Palette,
		labelKey: 'shell.userMenu.lookAndFeel',
		run: (shell, returnTo) => shell.setLookAndFeelOpen(true, returnTo)
	},
	{
		key: 'contactSupport',
		icon: LifeBuoy,
		labelKey: 'support.contact',
		run: (shell, returnTo) => shell.setSupportOpen(true, returnTo),
		// no channel outside production: hidden rather than a placeholder number
		visible: () => supportChannel() !== null
	},
	{
		key: 'signOut',
		icon: LogOut,
		labelKey: 'shell.userMenu.signOut',
		danger: true,
		run: () => void signOut()
	}
];

/** The entries this caller sees, in list order. */
export const visibleAccountEntries = (caps: Capabilities | null): readonly AccountEntry[] =>
	ACCOUNT_ENTRIES.filter((entry) => entry.visible?.(caps) ?? true);
