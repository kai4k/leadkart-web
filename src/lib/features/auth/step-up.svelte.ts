/**
 * "Confirm it's you": the second-factor code a signed-in person is asked again before entering a company,
 * impersonating, or carrying on after Go's step-up window. One per dialog; `StepUpField` draws it.
 *
 *   const stepUp = createStepUp();
 *   await stepUp.watch(() => doTheThing());      // a `step_up_required` shows the field
 *   await stepUp.submit(stepUp.code); await doTheThing();
 *
 * `says` is the dialog's `says`: true for a refusal the field already shows, so no banner repeats it.
 *
 * Svelte canon: a factory called in component setup.
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { refreshCapabilities } from '#lib/api/capabilities-refresh.ts';
import { ApiError, StepUpRequiredError } from '#lib/api/api-errors.ts';
import { createContextChangeMutation } from '#lib/api/mutations.ts';
import { stepUp as sendCode } from './api';
import { normaliseCode } from './mfa';

export interface StepUp {
	readonly needed: boolean;
	readonly error: string | null;
	/** What is typed into the field. */
	code: string;
	require(): void;
	/** The typed code as Go takes it, or undefined when none is asked. Throws (and says so) when it is mistyped. */
	answer(): string | undefined;
	/** Confirm with `code`, then read capabilities and every query again. */
	submit(code: string): Promise<void>;
	/** Run a call that may answer `step_up_required` or refuse the code; rethrows. */
	watch<T>(run: () => Promise<T>): Promise<T>;
	says(error: unknown): boolean;
	reset(): void;
}

const text = (key: string, values?: Record<string, number>): string => get(_)(key, { values });

export function createStepUp(): StepUp {
	const mutation = createContextChangeMutation<string>(
		async (qc, code) => {
			await sendCode(code);
			await refreshCapabilities();
			await qc.invalidateQueries();
		},
		{ inline: true }
	);
	let needed = $state(false);
	let code = $state('');
	let error = $state<string | null>(null);
	// the refusal the field shows; never read by a template, so not state
	let said: unknown;

	function mistyped(): Error {
		error = text('auth.errors.mfaCodeFormat');
		said = new Error('mfa_code_format');
		return said as Error;
	}

	function note(refusal: unknown): void {
		if (refusal instanceof StepUpRequiredError) {
			error = null;
		} else if (refusal instanceof ApiError && refusal.code === 'mfa_code_invalid') {
			const attempts = refusal.attemptsLeft ?? 0;
			error =
				attempts > 0
					? text('auth.errors.stepUpCodeInvalidLeft', { attempts })
					: text('errors.code.mfa_code_invalid');
			code = '';
		} else return;
		needed = true;
		said = refusal;
	}

	async function watch<T>(run: () => Promise<T>): Promise<T> {
		try {
			return await run();
		} catch (refusal) {
			note(refusal);
			throw refusal;
		}
	}

	const typed = (raw: string): string => {
		const answer = normaliseCode(raw);
		if (!answer) throw mistyped();
		error = null;
		return answer.code;
	};

	return {
		get needed() {
			return needed;
		},
		get error() {
			return error;
		},
		get code() {
			return code;
		},
		set code(value) {
			code = value;
		},
		require() {
			needed = true;
		},
		answer: () => (needed ? typed(code) : undefined),
		async submit(raw) {
			const accepted = typed(raw);
			await watch(() => mutation.mutateAsync(accepted));
			needed = false;
			code = '';
		},
		watch,
		says: (refusal) => refusal === said,
		reset() {
			needed = false;
			code = '';
			error = null;
			said = undefined;
			mutation.reset();
		}
	};
}
