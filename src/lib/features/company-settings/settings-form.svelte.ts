/**
 * The state of the company-settings form (a factory, ADR runes canon). The draft is the saved policy with
 * the person's edits laid over it, so a newer policy (another admin saved, or a conflict re-read) shows
 * through everywhere the person has not typed, and an edit is never lost to a reload. What is sent is
 * what moved, against the version the edits started from.
 */
import { ConflictError, describeError, ValidationError } from '#lib/api/api-errors.ts';
import { createBaseVersion } from '#lib/hooks/use-base-version.svelte.ts';
import type { CompanySettings, PatchCompanySettings } from './schemas';
import {
	advanceValueFor,
	changesOf,
	draftOf,
	REASON_MAX,
	reasonErrorCopy,
	reasonRequired,
	sameSetting,
	settingErrorCopy,
	validateDraft,
	type Draft,
	type DraftValue
} from './view-models';

const SAVE_FAILED = 'Could not save the settings. Try again.';
const STALE =
	'These settings changed since you opened them. The latest values are shown and your edits are kept: review them and save again.';

export interface SettingsFormOptions {
	settings: () => CompanySettings;
	/** The write: resolves when Go accepted it, rejects with the typed error otherwise. */
	save: (body: PatchCompanySettings) => Promise<unknown>;
}

export function createSettingsForm(o: SettingsFormOptions) {
	let edits = $state<Draft>({});
	let reason = $state('');
	let attempted = $state(false);
	let pending = $state(false);
	let banner = $state<string | null>(null);
	let serverErrors = $state<Record<string, string>>({});
	const base = createBaseVersion(() => o.settings().version);

	const saved = $derived(draftOf(o.settings().options, o.settings().policy));
	const draft = $derived<Draft>({ ...saved, ...edits });
	const moved = $derived(changesOf(o.settings().options, o.settings().policy, draft));
	const needsReason = $derived(reasonRequired(o.settings().options, moved.keys));
	const clientErrors = $derived.by(() => {
		const errors: Record<string, string> = {};
		for (const [key, code] of Object.entries(validateDraft(o.settings().options, draft))) {
			errors[key] = settingErrorCopy(code, key);
		}
		const text = reason.trim();
		if (needsReason && text === '') errors.reason = reasonErrorCopy('required');
		else if (text.length > REASON_MAX) errors.reason = reasonErrorCopy('too_long');
		return errors;
	});

	function edit(key: string, value: DraftValue): void {
		if (sameSetting(value, saved[key])) delete edits[key];
		else {
			base.hold();
			edits[key] = value;
		}
		if (Object.keys(edits).length === 0) base.release();
		delete serverErrors[key];
	}

	/** Go's refusals by field: a field it names that the form draws, else the one banner. */
	function takeRefusal(error: ValidationError): boolean {
		const fields = Object.entries(error.fields).filter(([key]) => key in saved || key === 'reason');
		if (fields.length === 0) return false;
		serverErrors = Object.fromEntries(
			fields.map(([key, code]) => [
				key,
				key === 'reason' ? reasonErrorCopy(code) : settingErrorCopy(code, key)
			])
		);
		return true;
	}

	return {
		get draft(): Draft {
			return draft;
		},
		value: (key: string): DraftValue | undefined => draft[key],
		set(key: string, value: DraftValue): void {
			edit(key, value);
			if (key === 'payment.advance_mode')
				edit('payment.advance_value', advanceValueFor(value, saved));
		},
		get reason(): string {
			return reason;
		},
		set reason(next: string) {
			reason = next;
			delete serverErrors.reason;
		},
		/** The dotted keys that differ from the saved policy. */
		get keys(): string[] {
			return moved.keys;
		},
		get dirty(): boolean {
			return moved.keys.length > 0;
		},
		get needsReason(): boolean {
			return needsReason;
		},
		get pending(): boolean {
			return pending;
		},
		get banner(): string | null {
			return banner;
		},
		/** What to say per field: Go's refusal, else our own check once a save was tried. */
		get errors(): Record<string, string> {
			return { ...(attempted ? clientErrors : {}), ...serverErrors };
		},
		/** Resolves true when Go accepted the change. */
		async submit(): Promise<boolean> {
			if (pending || moved.keys.length === 0) return false;
			attempted = true;
			banner = null;
			if (Object.keys(clientErrors).length > 0) return false;
			pending = true;
			try {
				await o.save({
					expected_version: base.value,
					changes: moved.changes,
					...(needsReason ? { reason: reason.trim() } : {})
				});
				edits = {};
				base.release();
				reason = '';
				attempted = false;
				serverErrors = {};
				return true;
			} catch (error) {
				// shown what the other person saved, saving again is the person's choice
				if (error instanceof ConflictError) base.release();
				if (!(error instanceof ValidationError && takeRefusal(error))) {
					banner = describeError(error, {
						fallback: SAVE_FAILED,
						status: { 403: "You don't have permission to change these settings.", 409: STALE }
					});
				}
				return false;
			} finally {
				pending = false;
			}
		},
		/** Drop every edit: back to the saved policy. */
		reset(): void {
			edits = {};
			base.release();
			reason = '';
			attempted = false;
			serverErrors = {};
			banner = null;
		}
	};
}

export type SettingsForm = ReturnType<typeof createSettingsForm>;
