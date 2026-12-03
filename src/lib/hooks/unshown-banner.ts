import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import type { z } from 'zod';
import { codeCopy } from '#lib/api/code-copy.ts';
import { fieldErrorCopy, fieldErrorsCopy } from '#lib/utils/field-error-copy.ts';
import { isShown, lineKey, lineOf } from '#lib/utils/line-errors.ts';

/**
 * A refusal a form cannot show on a field must still be SAID: an error (client or server) on a name the form does not
 * render, or a root-level one (an unknown key of a strict schema), reads as the banner. One rule for both branches of
 * `useForm.submit`, so a submit never refuses in silence.
 */
type Problems = { errors: Record<string, string>; banner: string | null };

const renderedNames = (formEl: HTMLElement | null): string[] | null =>
	formEl
		? [...formEl.querySelectorAll<HTMLElement>('[name]')].map((e) => e.getAttribute('name') ?? '')
		: null;

// not describeError: a ValidationError with fields reads "Check the highlighted fields.", true only for the rendered ones
const line = (code?: string): string => codeCopy(code) ?? get(_)('auth.errors.validation');

/**
 * The schema's first message per field, as catalogue keys: a field's own refusal under its name, and a refusal inside a
 * line of a list (`lines[3].quantity`) both under the list (`lines`) and under that line (`lines.3`, `line-errors.ts`).
 * A refusal of the whole object (no path) is `root`.
 */
export function schemaProblems(error: z.ZodError): {
	fields: Record<string, string>;
	root: boolean;
} {
	const fields: Record<string, string> = {};
	let root = false;
	for (const issue of error.issues) {
		const [field, index] = issue.path;
		if (field === undefined) {
			root = true;
			continue;
		}
		fields[String(field)] ??= issue.message;
		if (typeof index === 'number') fields[lineKey(String(field), index)] ??= issue.message;
	}
	return { fields, root };
}

/**
 * A field checked again under `validateOn: 'blur'`, against the schema's refusal now (`null`: the values pass). The
 * check is about the field, the list a line belongs to, and a list's lines: the fields of a line have no name of their
 * own, so leaving one checks the list (`FormSurfaceForm`). Each message that no longer applies goes; on `leave` the
 * field's own new message is set, and a list's new line messages with it. Returns the next errors, or null if unchanged.
 */
export function recheck(
	errors: Readonly<Record<string, string | undefined>>,
	refusal: z.ZodError | null,
	field: string,
	on: 'leave' | 'input'
): Record<string, string | undefined> | null {
	const now = refusal ? schemaProblems(refusal).fields : {};
	const line = lineOf(field);
	const owned = (key: string) => key === field || lineOf(key)?.list === field;
	const keys = [field, ...(line ? [line.list] : [])];
	for (const key of [...Object.keys(errors), ...Object.keys(now)]) {
		if (lineOf(key)?.list === field && !keys.includes(key)) keys.push(key);
	}
	const next = { ...errors };
	let changed = false;
	for (const key of keys) {
		const message = now[key];
		if (message === undefined) {
			changed ||= key in next;
			delete next[key];
		} else if (on === 'leave' && (key in next || owned(key))) {
			next[key] = fieldErrorCopy(message);
			changed = true;
		}
	}
	return changed ? next : null;
}

/** The schema refused the values: field messages, plus the banner when one has no control or is root-level. */
export function clientProblems(error: z.ZodError, formEl: HTMLElement | null): Problems {
	const { fields, root } = schemaProblems(error);
	const errors = fieldErrorsCopy(fields);
	const rendered = renderedNames(formEl);
	const orphan = rendered !== null && Object.keys(errors).some((f) => !isShown(f, rendered));
	return { errors, banner: root || orphan ? line() : null };
}

/** The API refused fields: those the form renders keep their message; any other is said in the banner instead. */
export function serverProblems(
	fields: Record<string, string>,
	code: string | undefined,
	formEl: HTMLElement | null
): Problems {
	const all = fieldErrorsCopy(fields) as Record<string, string>;
	const rendered = renderedNames(formEl);
	if (rendered === null || Object.keys(fields).every((f) => isShown(f, rendered))) {
		return { errors: all, banner: null };
	}
	const shown = Object.entries(all).filter(([f]) => isShown(f, rendered));
	return { errors: Object.fromEntries(shown), banner: line(code) };
}
