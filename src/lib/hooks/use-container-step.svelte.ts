/**
 * `createContainerStep` — which width steps an element has reached, read from its own box against the container-step
 * tokens (`--container-*`, a rem length in `tokens.css`), so a component can decide WHAT it renders by width (not only
 * what CSS shows): one source for the buttons and for the menu that holds the rest. The tokens are read once from the
 * computed style when the element is attached; the box is watched with a `ResizeObserver`. No px in a class or a literal.
 *
 *   const step = createContainerStep(['--container-bulk-3', '--container-bulk-4']);
 *   <div {@attach step.attach}> … step.value  // 0, 1 or 2: how many of the tokens the box has reached
 */
import type { Attachment } from 'svelte/attachments';

const FALLBACK_ROOT_SIZE = 16;

export interface ContainerStep {
	/** How many of the tokens (in the order given, narrowest first) the element's width has reached. */
	readonly value: number;
	readonly attach: Attachment<HTMLElement>;
}

export function createContainerStep(tokens: readonly string[]): ContainerStep {
	let value = $state(0);
	const attach: Attachment<HTMLElement> = (el) => {
		const style = getComputedStyle(el);
		const rem =
			parseFloat(getComputedStyle(document.documentElement).fontSize) || FALLBACK_ROOT_SIZE;
		const edges = tokens.map((t) => parseFloat(style.getPropertyValue(t)) * rem);
		const read = (width: number) => (value = edges.filter((edge) => width >= edge).length);
		read(el.getBoundingClientRect().width);
		if (typeof ResizeObserver === 'undefined') return;
		const watch = new ResizeObserver((entries) => read(entries[0]?.contentRect.width ?? 0));
		watch.observe(el);
		return () => watch.disconnect();
	};
	return {
		get value() {
			return value;
		},
		attach
	};
}
