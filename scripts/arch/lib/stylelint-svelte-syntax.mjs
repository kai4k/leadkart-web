/** PostCSS syntax for Stylelint: reads a Svelte component's <style> blocks and writes the rest back untouched. */
import postcss from 'postcss';
import { parse as parseSvelte } from 'svelte/compiler';
import { walk } from './lint-source.mjs';

function styleRanges(source, filename) {
	const ast = parseSvelte(source, { modern: true, filename });
	const ranges = ast.css ? [ast.css.content] : [];
	walk(ast.fragment, (node) => {
		const text = node.type === 'RegularElement' && node.name === 'style' && node.fragment.nodes[0];
		if (text) ranges.push(text);
	});
	return ranges.sort((a, b) => a.start - b.start);
}

function parse(css, options) {
	const source = String(css);
	const document = postcss.document();
	document.source = {
		input: new postcss.Input(source, options),
		start: { line: 1, column: 1, offset: 0 }
	};
	let written = 0;
	for (const { start, end } of styleRanges(source, options?.from)) {
		// Blanking what precedes the block keeps every line and column where it is in the component.
		const padding = source.slice(0, start).replace(/[^\r\n]/g, ' ');
		const root = postcss.parse(padding + source.slice(start, end), options);
		if (root.first) root.first.raws.before = root.first.raws.before.slice(padding.length);
		else root.raws.after = root.raws.after.slice(padding.length);
		root.raws.codeBefore = source.slice(written, start);
		document.append(root);
		written = end;
	}
	document.raws.codeAfter = source.slice(written);
	return document;
}

function stringify(node, builder) {
	if (node.type !== 'document') return postcss.stringify(node, builder);
	for (const root of node.nodes) {
		builder(root.raws.codeBefore);
		postcss.stringify(root, builder);
	}
	builder(node.raws.codeAfter);
}

export default { parse, stringify };
