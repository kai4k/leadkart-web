import { describe, expect, it } from 'vitest';
import { readsFiles, runsEverything } from '../../../scripts/ci/affected-tests.mjs';

describe('affected-tests: what a pull request runs', () => {
	it('runs everything when the import graph cannot judge the change', () => {
		for (const line of [
			'M\tpackage-lock.json',
			'M\tvitest.config.ts',
			'M\ttsconfig.json',
			'M\ttests/unit/setup.ts',
			'A\ttests/unit/stubs/app-state.ts',
			'M\t.github/workflows/ci.yml',
			'D\tsrc/lib/utils/old.ts',
			'R100\tsrc/a.ts\tsrc/b.ts'
		])
			expect(runsEverything([line]), line).toBe(true);
		expect(runsEverything(['M\tsrc/lib/features/crm/api/api.ts', 'A\tstatic/x.svg'])).toBe(false);
	});

	it('always runs a test that reads files, directly or through a helper', () => {
		expect(readsFiles("import { readFileSync } from 'node:fs';", [])).toBe(true);
		expect(readsFiles("const all = import.meta.glob('/src/**');", [])).toBe(true);
		expect(readsFiles("import { walk } from '../helpers/source-files';", ['source-files'])).toBe(
			true
		);
		expect(readsFiles("import { sum } from '#lib/utils/sum';", ['source-files'])).toBe(false);
	});
});
