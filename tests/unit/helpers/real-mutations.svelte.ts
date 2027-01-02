import { onDestroy } from 'svelte';
import type { QueryClient } from '@tanstack/svelte-query';
import type * as TanstackQuery from '@tanstack/svelte-query';

/**
 * The ONE test double for TanStack's Svelte binding: real mutation machinery (settling, the
 * client's invalidation, `onSuccess`, toasts) against a real `QueryClient`; only the context
 * lookup and the Svelte binding are replaced. Use it from a `vi.mock` factory:
 *
 *   const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
 *   vi.mock('@tanstack/svelte-query', async (importOriginal) =>
 *     (await import('../helpers/real-mutations.svelte.ts')).withRealMutations(
 *       await importOriginal(), () => h.qc));
 *
 * `createMutation` returns the bare observer (`mutate()` is the promise, `options` is readable)
 * plus the binding's `mutateAsync` and a REACTIVE `isPending`, so a component under test sees the
 * button disable while the call is in flight, and a reactive `error`. Anything else (a fake `createQuery`) goes in `overrides`.
 */
export function withRealMutations(
	actual: typeof TanstackQuery,
	qc: () => QueryClient,
	overrides: Record<string, unknown> = {},
	/** `swallowRejections`: `mutate()` resolves on failure, like the real binding (a component calls it without a catch). */
	opts: { swallowRejections?: boolean } = {}
) {
	return {
		...actual,
		createQuery: () => undefined,
		useQueryClient: () => qc(),
		createMutation: (options: () => never) => {
			const observer = new actual.MutationObserver(qc(), options());
			let pending = $state(false);
			let error = $state.raw<Error | null>(null);
			const unsubscribe = observer.subscribe((result) => {
				pending = result.isPending;
				error = result.error;
			});
			// like the real binding: a component that goes away takes its observer with it (an `inlineErrors`
			// failure that lands later then toasts); outside a component there is nothing to tie it to
			try {
				onDestroy(unsubscribe);
			} catch {
				/* not in a component's setup */
			}
			Object.defineProperty(observer, 'isPending', { get: () => pending });
			Object.defineProperty(observer, 'error', { get: () => error });
			// like the real binding: `mutateAsync` REJECTS on failure even where `mutate` swallows it
			const rejecting = observer.mutate.bind(observer);
			if (opts.swallowRejections) {
				const mutate = observer.mutate.bind(observer);
				observer.mutate = ((vars, mutateOpts) =>
					mutate(vars, mutateOpts).catch(() => undefined)) as typeof observer.mutate;
			}
			Object.defineProperty(observer, 'mutateAsync', {
				value: (vars: never) => rejecting(vars)
			});
			return observer;
		},
		...overrides
	};
}
