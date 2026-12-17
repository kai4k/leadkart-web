/**
 * A release ships the owner's legal text (O-7): a `[[owner: …]]` placeholder left in a legal document fails the
 * production build here. Runs in the `built` project (it reads build/), which release.yml runs on a version tag
 * before the image is built; the PR build does not, so drafts can land before the owner's text does.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const BUILD = resolve(__dirname, '../../../build');
const PLACEHOLDER = '[[owner:';

function textFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return textFiles(path);
		return /\.(js|html)$/.test(name) ? [path] : [];
	});
}

describe.skipIf(!existsSync(BUILD) && !process.env.CI)('the production build', () => {
	it('legal documents carry no placeholder', () => {
		const files = textFiles(BUILD);
		// the scan is not vacuous: the legal pages are in this build
		expect(files.some((f) => readFileSync(f, 'utf8').includes('Grievance officer'))).toBe(true);
		const left = files.filter((f) => readFileSync(f, 'utf8').includes(PLACEHOLDER));
		expect(left, `a legal text still has a ${PLACEHOLDER} …]] placeholder`).toEqual([]);
	});
});
