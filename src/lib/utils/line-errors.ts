/**
 * The one way a form says which line of a list is wrong. A form's errors are keyed by field name; the lines of a list
 * field (`lines`, `items`, `allocations`) have no name of their own, so a line's error is kept under `<list>.<index>`
 * beside the list's own key. Who writes them: the schema's refusal of a line (`clientProblems`), Go's refusal of a line
 * it names (`onLines`), a form that knows which line a code-only refusal is about. Who reads them: `LineItemsEditor`,
 * which says a line's error on that line and the list's own error under the lines only when no line already says it.
 */

/** The key of one line's error: `lines.2`. */
export const lineKey = (list: string, index: number): string => `${list}.${index}`;

/** The list and the line a key is about (`lines.2` → `lines`, 2), or null for any other key. */
export function lineOf(key: string): { list: string; index: number } | null {
	const at = /^(.+)\.(\d+)$/.exec(key);
	return at ? { list: at[1], index: Number(at[2]) } : null;
}

/** Whether `key` is said where it can be: on a rendered control, or on a line of a rendered list. */
export function isShown(key: string, rendered: readonly string[]): boolean {
	if (rendered.includes(key)) return true;
	const line = lineOf(key);
	return line !== null && rendered.includes(line.list);
}
