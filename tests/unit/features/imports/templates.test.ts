import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '#lib/features/imports/templates.ts';
import { isPrecached } from '../../../../src/service-worker/precache-filter.ts';

describe('TEMPLATES', () => {
	it('the team template has the documented columns', () => {
		expect(TEMPLATES.users?.headers).toEqual([
			'First name',
			'Last name',
			'Email',
			'Role',
			'Reports to (email)'
		]);
	});

	it.each(Object.entries(TEMPLATES))(
		'%s: every example row fills every column; the file is fetched on an import view only',
		(_, template) => {
			for (const row of template.example) expect(row).toHaveLength(template.headers.length);
			expect(template.file).toMatch(/^\/import-templates\/[\w-]+\.xlsx$/);
			expect(isPrecached(template.file.slice(1))).toBe(false);
		}
	);
});
