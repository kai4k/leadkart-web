/**
 * `{@attach portal}`: moves the element to the end of <body> while it is on the page, and takes it away with the
 * component. For a printable document (`data-print-document`, print.css), which must be a child of <body> to be the
 * whole printed page.
 */
export function portal(node: HTMLElement): () => void {
	document.body.appendChild(node);
	return () => node.remove();
}
