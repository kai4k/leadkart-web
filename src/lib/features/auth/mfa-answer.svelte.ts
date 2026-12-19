/**
 * The answer of a second-factor form (verify, and the first code of an enrolment) as the screen shows it: the wait
 * Go asks for (createActionWait) plus the tries left on a wrong code.
 *
 * Svelte canon: a factory called in component setup.
 */
import type { ActionResult } from '$app/forms';
import type { ActionFormResult } from '#lib/components/form/index.ts';
import { createActionWait, type WaitExtras } from './action-wait.svelte.ts';

export type MfaAnswer = ActionFormResult<WaitExtras & { attemptsLeft: number }>;

export function createMfaAnswer(answer: () => MfaAnswer | null | undefined) {
	const wait = createActionWait(answer);
	const attemptsLeft = (): number => Math.max(answer()?.attemptsLeft ?? 0, 0);

	return {
		/** The submit button is off while a wait counts. */
		get blocks(): boolean {
			return wait.blocks;
		},
		/** The banner's placeholders. */
		get values(): Record<string, number> {
			return { seconds: wait.remaining, attempts: attemptsLeft() };
		},
		/** The form's `result`: a wrong code says how many tries are left. */
		get shown(): MfaAnswer | null | undefined {
			const form = answer();
			return form?.formErrorKey === 'errors.code.mfa_code_invalid' && attemptsLeft() > 0
				? { ...form, formErrorKey: 'auth.errors.mfaCodeInvalidLeft' }
				: wait.shown(form);
		},
		onResult(result: ActionResult): void {
			wait.restart(result.type === 'failure' ? result.data : null);
		}
	};
}
