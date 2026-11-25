import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { session } from '#lib/features/auth/index.ts';
import { confirmLeave } from '#lib/hooks/use-leave-guard.svelte.ts';

/**
 * Sign out, from the user menu and from the phone's More sheet (one flow, two entrances). Unsaved input is
 * asked about ONCE, before the request; declining changes nothing. After a yes the sign-out releases every
 * guard itself (it is never blocked again), and a security reset never asks (`confirmLeave` is silent).
 */
export async function signOut(): Promise<void> {
	if (!confirmLeave()) return;
	try {
		await session.logout();
	} catch {
		/* ignore: the BFF clears cookies regardless; navigate anyway */
		await goto(resolve('signin'));
	}
}
