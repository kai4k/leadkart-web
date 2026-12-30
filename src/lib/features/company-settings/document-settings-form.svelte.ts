/**
 * The state of the document-settings form. Like the business-rules form, the draft is the saved settings with the
 * person's edits laid over them, so what another admin saved shows through every field the person has not typed in.
 * A save replaces every field, against the version the edits started from.
 */
import { ConflictError, describeError, ValidationError } from '#lib/api/api-errors.ts';
import { createBaseVersion } from '#lib/hooks/use-base-version.svelte.ts';
import type { DocumentSettings, SaveDocumentSettings } from './schemas';
import {
	documentBodyOf,
	documentDraftOf,
	documentErrorCopy,
	documentProblems,
	type DocumentDraft,
	type DocumentDraftKey
} from './view-models-document-settings';

const SAVE_FAILED = 'Could not save the settings. Try again.';
const STALE =
	'Someone else saved these settings. Their changes are shown and yours are kept: review them and save again.';

export interface DocumentSettingsFormOptions {
	settings: () => DocumentSettings;
	save: (body: SaveDocumentSettings) => Promise<unknown>;
}

export function createDocumentSettingsForm(o: DocumentSettingsFormOptions) {
	let edits = $state<Partial<DocumentDraft>>({});
	let attempted = $state(false);
	let pending = $state(false);
	let banner = $state<string | null>(null);
	let serverErrors = $state<Record<string, string>>({});
	const base = createBaseVersion(() => o.settings().version);

	const saved = $derived(documentDraftOf(o.settings()));
	const draft = $derived({ ...saved, ...edits } as DocumentDraft);
	const clientErrors = $derived(
		Object.fromEntries(
			Object.entries(documentProblems(draft)).map(([key, code]) => [
				key,
				documentErrorCopy(code, key)
			])
		)
	);

	function set<K extends DocumentDraftKey>(key: K, value: DocumentDraft[K]): void {
		if (JSON.stringify(value) === JSON.stringify(saved[key])) delete edits[key];
		else {
			base.hold();
			edits[key] = value;
		}
		if (Object.keys(edits).length === 0) base.release();
		delete serverErrors[key];
		// Go and the check both report the QR switch without its ID on the ID field
		if (key === 'show_upi_qr') delete serverErrors.upi_id;
	}

	function takeRefusal(error: ValidationError): boolean {
		const fields = Object.entries(error.fields).filter(([key]) => key in saved);
		if (fields.length === 0) return false;
		serverErrors = Object.fromEntries(
			fields.map(([key, code]) => [key, documentErrorCopy(code, key)])
		);
		return true;
	}

	function reset(): void {
		edits = {};
		base.release();
		attempted = false;
		serverErrors = {};
		banner = null;
	}

	return {
		get draft(): DocumentDraft {
			return draft;
		},
		set,
		setCopy(kind: string, index: number, value: string): void {
			const key = `copy_labels.${kind}` as const;
			set(
				key,
				(draft[key] ?? []).map((label, i) => (i === index ? value : label))
			);
		},
		get dirty(): boolean {
			return Object.keys(edits).length > 0;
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
		async submit(): Promise<boolean> {
			if (pending || Object.keys(edits).length === 0) return false;
			attempted = true;
			banner = null;
			if (Object.keys(clientErrors).length > 0) return false;
			pending = true;
			try {
				await o.save(documentBodyOf(draft, base.value));
				reset();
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
		reset
	};
}
