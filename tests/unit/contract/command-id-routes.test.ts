import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMAND_ID_ROUTES } from '#lib/utils/command-routes.ts';

// The pinned spec, read as text: path keys at two spaces, methods at four.
function postOperations(): Map<string, string> {
	const spec = readFileSync('src/lib/api/generated/openapi.yaml', 'utf8').replace(/\r/g, '');
	const operations = new Map<string, string>();
	for (const block of spec.split(/\n(?= {2}\/)/)) {
		const path = /^ {2}\/api\/(\S+):\n/.exec(block)?.[1];
		const post = /\n {4}post:\n([\s\S]*?)(?=\n {4}\w+:\n|\n\S|$)/.exec(block)?.[1];
		if (path && post !== undefined) operations.set(path.replace(/\{[^}]*\}/g, '{}'), post);
	}
	return operations;
}

describe('the routes that need X-Command-Id', () => {
	const operations = postOperations();

	it('are POSTs Go serves', () => {
		expect(COMMAND_ID_ROUTES.filter((route) => !operations.has(route))).toEqual([]);
	});

	it('cover every operation the spec requires the header on', () => {
		const required = [...operations]
			.filter(([, post]) => post.includes('parameters/XCommandIdRequired'))
			.map(([route]) => route);
		expect(required.filter((route) => !COMMAND_ID_ROUTES.includes(route))).toEqual([]);
	});
});
