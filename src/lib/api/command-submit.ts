/**
 * The `X-Command-Id` of a write: one id per user intent. An intent is the form that is open, or one row's action on the
 * record as the user saw it; the id is made at its first send and kept until the write succeeds or the intent ends, so a
 * send repeated after a lost answer is the same command. It is never derived from the content and never expires.
 *
 *   const submit = createCommandSubmit(mutation, () => open);            // a form: ends when the form closes
 *   const approve = createRowSubmit(mutation, () => detail.data);       // a row action: ends when the record changes
 *   await submit(payload);
 *
 * The record is compared whole, so no field has to be picked as its version. A row action that succeeded but lost its
 * answer changes the record; once the screen has read that, the same button later (pause, resume, pause) is a new intent.
 */
import { SvelteMap } from 'svelte/reactivity';
import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
import { ALREADY_APPLIED } from './already-applied.ts';
import { ApiError } from './api-errors.ts';

const SAVED_EARLIER = [ALREADY_APPLIED, 'idempotency.key_reuse'];

type Command = { commandId: string; id?: string };
type Submit<P, R> = (payload: Omit<P, 'commandId'>, intent?: string) => Promise<R>;
type Intents = Map<string, { commandId: string; seen: string | undefined }>;

function send<P extends Command, R>(
	mutation: { mutateAsync(payload: P): Promise<R> },
	ids: Intents,
	read: (intent: string) => string | undefined,
	over: (error: unknown) => boolean
): Submit<P, R> {
	return async (payload, intent = (payload as { id?: string }).id ?? '') => {
		const kept = ids.get(intent) ?? { commandId: crypto.randomUUID(), seen: read(intent) };
		ids.set(intent, kept);
		try {
			const answer = await mutation.mutateAsync({ ...payload, commandId: kept.commandId } as P);
			ids.delete(intent);
			return answer;
		} catch (error) {
			if (over(error)) ids.delete(intent);
			throw error;
		}
	};
}

/** A form's write: the id lives as long as the form. */
export function createCommandSubmit<P extends Command, R>(
	mutation: { mutateAsync(payload: P): Promise<R> },
	/** A form's surface (its open flag, the record or selection it is about): a change ends the intent. */
	form: () => unknown
): Submit<P, R> {
	const ids: Intents = new Map();
	// compared here: the effect also re-runs when the surface is re-read with the same value
	let seen: unknown;
	useResetOnChange(form, {
		reset: () => {
			const now = form();
			if (now !== seen) ids.clear();
			seen = now;
		}
	});
	return send(
		mutation,
		ids,
		() => undefined,
		() => false
	);
}

/** A row's or button's write: the id belongs to the record as it was when pressed. */
export function createRowSubmit<P extends Command, R>(
	mutation: { mutateAsync(payload: P): Promise<R> },
	/** The record the intent acts on, as the screen reads it now. `null`: the intent name holds a never-reused version. */
	record: ((intent: string) => unknown) | null
): Submit<P, R> {
	const ids: Intents = new SvelteMap();
	const read = (intent: string) => {
		const now = record?.(intent);
		return now === undefined ? undefined : JSON.stringify(now);
	};
	if (record)
		useResetOnChange(() => [...ids.keys()].map(read), {
			reset: () => {
				for (const [intent, { seen }] of ids) {
					const now = read(intent);
					if (now !== undefined && seen !== undefined && now !== seen) ids.delete(intent);
				}
			}
		});
	// Go says it is already saved: the next press is a new intent
	return send(
		mutation,
		ids,
		read,
		(error) => error instanceof ApiError && SAVED_EARLIER.includes(error.code ?? '')
	);
}
