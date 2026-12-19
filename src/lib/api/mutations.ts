/**
 * Shared mutation helper. A mutation that answers 204 (or an id-only body) invalidates and
 * refetches. One that answers the updated DTO (ADR 0038; deactivate) writes it into
 * the cache from `onSuccess` and invalidates nothing: the response IS the refetch.
 *
 * ONE vocabulary (also used by `useOptimisticMutation`, which is built on
 * `resourceMutationOptions`): `fn`, `invalidate(vars, data)`, `successToast(vars, data)`,
 * `inlineErrors`, `onSuccess(vars, data)`, `undo(vars, data)`, `mutationKey`.
 * Arguments are ALWAYS `(vars, data)`.
 *
 * IDS TRAVEL IN THE MUTATION VARIABLES. `fn`, `invalidate` and `successToast` receive the
 * entity id through `vars`; never close over a route param or `$state` id when the
 * mutation is created (the creation-time value goes stale on navigation: a prior bug class
 * in this repo). Create the mutation once, call `mutate({ id, ... })`.
 *
 * Cache coherence rules (every query hook follows them):
 *  1. A mutation invalidates the detail key of every entity it changes, plus
 *     every list prefix that shows that entity. Invalidation is awaited, so
 *     the mutation resolves after the refetch.
 *  2. `setQueryData` from a response only where Go returns the updated DTO (never an id-only body):
 *     `writes` does it, and falls back to invalidating the same keys when Go answered 204 (the caller
 *     cannot read the resource).
 *  3. Optimistic updates (lead stage and temperature, session revoke) use
 *     `useOptimisticMutation`, which snapshots, projects, rolls back and
 *     reuses this helper for invalidation, toast and meta.
 *  4. A form or dialog that shows the error inline sets `inlineErrors: true`.
 *     That sets `meta.skipErrorToast` and avoids a double toast, for as long as the
 *     consumer is still observing the mutation. If it unmounted (or a later `mutate()`
 *     superseded this one) before the failure landed, the global handler toasts instead,
 *     so a failure is never silent (see `query-client.ts`). Otherwise the global
 *     `MutationCache` toast is the only error toast, and hooks never toast errors themselves.
 */
import {
	createMutation,
	useQueryClient,
	type QueryClient,
	type QueryKey
} from '@tanstack/svelte-query';
import { toast } from '#lib/components/ui/index.ts';
import { refreshCapabilities } from './capabilities-refresh.ts';

/**
 * THE inline-errors flag (`meta.skipErrorToast`): the consumer renders the failure itself, so the
 * global handler stays quiet while that consumer is still observing the mutation. The helper sets
 * it for `inlineErrors: true`; a hook that must stay a raw `createMutation` (optimistic writes,
 * multi-key cache seeding) spreads this instead of spelling the key.
 */
export const INLINE_ERRORS_META = { skipErrorToast: true } as const;

/**
 * `INLINE_ERRORS_META` of a consumer that also asks for the second factor itself (`createStepUp`): its
 * `step_up_required` opens no page-level prompt on top of its own field. Any other inline form raises it.
 */
export const OWN_STEP_UP_META = { ...INLINE_ERRORS_META, ownStepUp: true } as const;

export interface ResourceMutationOptions<TVars, TData> {
	fn: (vars: TVars) => Promise<TData>;
	invalidate: (vars: TVars, data: TData) => readonly QueryKey[];
	/**
	 * Entries the answer itself refreshes. Go answers a mutation with the GET-identical DTO when the caller
	 * can read it, else 204 (`null` here): with a DTO each `[key, value]` is written with `setQueryData`
	 * (the response IS the refetch); without one each key is invalidated instead. The keys must not depend
	 * on `data`. List prefixes stay in `invalidate`, which always runs.
	 */
	writes?: (vars: TVars, data: TData) => ReadonlyArray<readonly [QueryKey, unknown]>;
	/**
	 * The mutation can change the CALLER's own roles or permissions (role assignment, a role's
	 * permissions, an approved request): the session's capabilities are re-read after it.
	 */
	refreshesCapabilities?: boolean;
	/** An empty string shows no toast. */
	successToast?: string | ((vars: TVars, data: TData) => string);
	/** `warning` for a partial success; defaults to `success`. */
	successToastVariant?: (vars: TVars, data: TData) => 'success' | 'warning';
	inlineErrors?: boolean;
	/** Inline errors, and the consumer asks for the second factor itself (`OWN_STEP_UP_META`). */
	ownStepUp?: boolean;
	onSuccess?: (vars: TVars, data: TData) => void | Promise<void>;
	/** Adds an Undo button to the success toast (needs `successToast`). */
	undo?: (vars: TVars, data: TData) => void | Promise<void>;
	/** Toast duration; defaults to 5 s (10 s when `undo` is set). */
	toastDurationMs?: number;
	mutationKey?: QueryKey;
	/**
	 * How long TanStack keeps the finished mutation (its answer) once nothing observes it; the default is 5 minutes.
	 * `0` for an answer that is a one-time secret (a temporary password): it goes the moment the dialog that asked
	 * lets go of the mutation (`useResetOnChange`), so it never sits in the mutation cache.
	 */
	gcTime?: number;
	/**
	 * Keys re-read when the mutation FAILS: for a multi-call write whose earlier calls committed (a bulk transfer in
	 * batches), so the screen shows what moved instead of the state before the run.
	 */
	invalidateOnError?: (vars: TVars, error: Error) => readonly QueryKey[];
}

export function resourceMutationOptions<TVars, TData>(
	qc: QueryClient,
	o: ResourceMutationOptions<TVars, TData>
) {
	return {
		mutationKey: o.mutationKey,
		...(o.gcTime !== undefined && { gcTime: o.gcTime }),
		mutationFn: o.fn,
		meta: o.ownStepUp ? OWN_STEP_UP_META : o.inlineErrors ? INLINE_ERRORS_META : undefined,
		onError: async (error: Error, vars: TVars) => {
			await Promise.all(
				(o.invalidateOnError?.(vars, error) ?? []).map((queryKey) =>
					qc.invalidateQueries({ queryKey })
				)
			);
		},
		onSuccess: async (data: TData, vars: TVars) => {
			const answered = data !== null && data !== undefined;
			const written = o.writes?.(vars, data) ?? [];
			if (answered) for (const [queryKey, value] of written) qc.setQueryData(queryKey, value);
			await Promise.all(
				[
					...o.invalidate(vars, data),
					// no DTO came back (a 204): the written keys are re-read instead
					...(answered ? [] : written.map(([queryKey]) => queryKey))
				].map((queryKey) => qc.invalidateQueries({ queryKey }))
			);
			if (o.refreshesCapabilities) void refreshCapabilities();
			const copy =
				typeof o.successToast === 'function' ? o.successToast(vars, data) : o.successToast;
			if (copy) {
				const undo = o.undo;
				const show =
					o.successToastVariant?.(vars, data) === 'warning' ? toast.warning : toast.success;
				show(
					copy,
					undo
						? {
								duration: o.toastDurationMs ?? 10_000,
								action: {
									label: 'Undo',
									// The undo runs as a mutation of its own, so a failure reaches the
									// MutationCache's one global handler (session guard, then toast).
									onClick: () => {
										void qc
											.getMutationCache()
											.build(qc, { mutationFn: async () => undo(vars, data) })
											.execute(undefined)
											.catch(() => {}); // already reported by that handler
									}
								}
							}
						: o.toastDurationMs
							? { duration: o.toastDurationMs }
							: undefined
				);
			}
			await o.onSuccess?.(vars, data);
		}
	};
}

export function createResourceMutation<TVars, TData = void>(
	o: ResourceMutationOptions<TVars, TData>
) {
	const qc = useQueryClient();
	return createMutation<TData, Error, TVars>(() => resourceMutationOptions(qc, o));
}

/**
 * A change of the context the BFF acts in (enter or exit an operator scope, start or stop impersonating): no resource
 * written and nothing to invalidate, so not a `createResourceMutation` (rule 11). `change` follows the BFF's new
 * fingerprint with `changeScopeContext`, which resets every query itself. `inline`: the caller shows a refusal itself.
 */
export function contextChangeMutationOptions<TVars>(
	qc: QueryClient,
	change: (qc: QueryClient, vars: TVars) => Promise<void>,
	opts: { inline?: boolean; ownStepUp?: boolean } = {}
) {
	const meta = opts.ownStepUp ? OWN_STEP_UP_META : opts.inline ? INLINE_ERRORS_META : undefined;
	return {
		mutationFn: (vars: TVars) => change(qc, vars),
		...(meta ? { meta } : {})
	};
}

/** `contextChangeMutationOptions` as a mutation of the component's query client. */
export function createContextChangeMutation<TVars = void>(
	change: (qc: QueryClient, vars: TVars) => Promise<void>,
	opts: { inline?: boolean; ownStepUp?: boolean } = {}
) {
	const qc = useQueryClient();
	return createMutation<void, Error, TVars>(() => contextChangeMutationOptions(qc, change, opts));
}
