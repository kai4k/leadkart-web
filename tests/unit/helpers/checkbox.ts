/**
 * Finding a checkbox the way a person and a screen reader do in a component test: by its accessible name, computed as a
 * browser computes it (`dom-accessibility-api`), so a test also proves the name carries the visible label (WCAG 2.5.3).
 */
import { computeAccessibleName } from 'dom-accessibility-api';

/** The checkbox whose accessible name is `name`; throws when none or several are. */
export function checkboxNamed(name: string, root: ParentNode = document): HTMLButtonElement {
	const found = [...root.querySelectorAll<HTMLButtonElement>('[role="checkbox"]')].filter(
		(b) => computeAccessibleName(b) === name
	);
	if (found.length !== 1) throw new Error(`${found.length} checkboxes named "${name}"`);
	return found[0]!;
}
