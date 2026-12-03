import { flushSync } from 'svelte';
import { createMutation, type QueryClient } from '@tanstack/svelte-query';

/**
 * TanStack's REAL Svelte `createMutation` (not a test double) in an effect root, on the given client: for a test of what
 * the binding itself does (when it applies an observer result). Runes only compile in `.svelte.ts`.
 */
export function mutationInRoot(client: QueryClient, mutationFn: () => Promise<unknown>) {
	let mutation!: ReturnType<typeof createMutation<unknown, Error, void>>;
	const dispose = $effect.root(() => {
		mutation = createMutation<unknown, Error, void>(
			() => ({ mutationFn }),
			() => client
		);
	});
	flushSync();
	return {
		get status() {
			return mutation.status;
		},
		mutate: () => mutation.mutate(),
		dispose
	};
}
