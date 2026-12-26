/**
 * The `X-Command-Id` of a write: one id per user intent. An intent is the form that is open, or one row's action; the id
 * is made at its first send and kept until the write succeeds or the form closes, so a send repeated after a lost answer
 * is the same command. It is never derived from the content and never expires.
 *
 *   const submit = createCommandSubmit(mutation, () => open); // a form: the id lives as long as the form
 *   const approve = createCommandSubmit(mutation);             // row actions: one id per `payload.id`
 *   await submit(payload);
 */
import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
import { ALREADY_APPLIED } from './already-applied.ts';
import { ApiError } from './errors.ts';

const SAVED_EARLIER = [ALREADY_APPLIED, 'idempotency.key_reuse'];

export function createCommandSubmit<P extends { commandId: string; id?: string }, R>(
	mutation: { mutateAsync(payload: P): Promise<R> },
	/** A form's surface (its open flag, the record or selection it is about): a change ends the intent. */
	form?: () => unknown
): (payload: Omit<P, 'commandId'>, intent?: string) => Promise<R> {
	const ids = new Map<string, string>();
	if (form) {
		// compared here: the effect also re-runs when the surface is re-read with the same value
		let seen: unknown;
		useResetOnChange(form, {
			reset: () => {
				const now = form();
				if (now !== seen) ids.clear();
				seen = now;
			}
		});
	}
	return async (payload, intent = (payload as { id?: string }).id ?? '') => {
		const commandId = ids.get(intent) ?? crypto.randomUUID();
		ids.set(intent, commandId);
		try {
			const answer = await mutation.mutateAsync({ ...payload, commandId } as P);
			ids.delete(intent);
			return answer;
		} catch (error) {
			// a row action is over once Go says an earlier send was saved; a form keeps its id while it stays open
			if (!form && error instanceof ApiError && SAVED_EARLIER.includes(error.code ?? ''))
				ids.delete(intent);
			throw error;
		}
	};
}
