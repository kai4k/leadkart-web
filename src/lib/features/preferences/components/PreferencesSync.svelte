<script lang="ts">
	/**
	 * PreferencesSync: headless. Mounted once in the signed-in shell, so it runs after sign-in and never on
	 * the sign-in pages. It reads the person's saved look from Go when the shell opens and saves the Look and
	 * feel panel's changes (the cookie has already taken them). All the rules are in `createPreferencesSync`.
	 */
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import { toast } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { createPreferencesSync } from '../preferences-sync';
	import { getPreferences } from '../context';
	import { readKnownLook, rememberLook } from '../session-look-preference';

	interface Props {
		/**
		 * Is there a server copy for this session? The shell says: not while impersonating (Go refuses the
		 * resource for that token) and not while a password change is pending (Go refuses everything else).
		 */
		serverCopy: boolean;
	}
	let { serverCopy }: Props = $props();

	const preferences = getPreferences();
	// the saved look is read once per sign-in session in this tab, for this person: after that, the look Go last
	// answered is the baseline the cookie is compared with
	const personId = () =>
		(page.data as { capabilities?: { person_id?: string } } | undefined)?.capabilities?.person_id;
	const sync = createPreferencesSync({
		store: preferences,
		session: {
			known: () => {
				const id = personId();
				return id === undefined ? null : readKnownLook(id);
			},
			remember: (look) => {
				const id = personId();
				if (id !== undefined) rememberLook(id, look);
			}
		},
		serverCopy: () => serverCopy,
		onError: (err) =>
			toast.error(describeError(err, { fallback: "Your look couldn't be saved to your account." }))
	});

	onMount(() => sync.dispose);

	// the first read, and again whenever the server copy comes back within this mount (impersonation ended)
	$effect(() => {
		if (serverCopy) untrack(() => void sync.pull());
	});

	// every value the store holds is read, so any axis that moves runs this again
	$effect(() => {
		void preferences.all;
		sync.changed();
	});
</script>
