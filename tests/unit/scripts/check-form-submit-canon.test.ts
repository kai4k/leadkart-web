import { describe, expect, it } from 'vitest';
import { violationsIn } from '../../../scripts/arch/check-form-submit-canon.mjs';

const form = (inner: string) => `<script lang="ts"></script>\n<form>\n${inner}\n</form>`;
const lines = (src: string): number[] => violationsIn(src).map((v) => v.line);

describe('check-form-submit-canon: what passes', () => {
	it('a submit inside ActionFooter', () => {
		expect(lines(form('<ActionFooter><Button type="submit">Save</Button></ActionFooter>'))).toEqual(
			[]
		);
	});
	it('a submit inside the .form-footer class, a Dialog.Footer, or a full-width auth button', () => {
		expect(
			lines(form('<div class="form-footer"><Button type="submit">Save</Button></div>'))
		).toEqual([]);
		expect(
			lines(form('<Dialog.Footer><Button type="submit">Save</Button></Dialog.Footer>'))
		).toEqual([]);
		expect(lines(form('<Button type="submit" fullWidth>Sign in</Button>'))).toEqual([]);
	});
});

describe('check-form-submit-canon: what still fails', () => {
	it('a bare submit directly in the form', () => {
		expect(lines(form('<Button type="submit">Save</Button>'))).toEqual([3]);
	});
	it('a raw submit button in an ordinary wrapper', () => {
		expect(
			lines(form('<div class="flex gap-2"><button type="submit">Save</button></div>'))
		).toEqual([3]);
	});
	it('a submit that comes BEFORE the ActionFooter, outside it', () => {
		expect(
			lines(
				form(
					'<Button type="submit">Save</Button>\n<ActionFooter><Button variant="ghost">Cancel</Button></ActionFooter>'
				)
			)
		).toEqual([3]);
	});
	it('a submit AFTER a closed ActionFooter: the footer no longer encloses it', () => {
		expect(
			lines(
				form(
					'<ActionFooter><Button variant="ghost">Cancel</Button></ActionFooter>\n<Button type="submit">Save</Button>'
				)
			)
		).toEqual([4]);
	});
	it('a submit after a closed .form-footer div, and after a closed Dialog.Footer', () => {
		expect(
			lines(form('<div class="form-footer"></div>\n<Button type="submit">Save</Button>'))
		).toEqual([4]);
		expect(
			lines(form('<Dialog.Footer>x</Dialog.Footer>\n<button type="submit">Save</button>'))
		).toEqual([4]);
	});
	it('a wrapper that encloses an inner element still counts: the submit in a nested div', () => {
		expect(
			lines(
				form(
					'<ActionFooter><div class="flex"><Button type="submit">Save</Button></div></ActionFooter>'
				)
			)
		).toEqual([]);
	});
	it('a wrapper OUTSIDE the form does not count', () => {
		const src = `<div class="form-footer"><form>\n<Button type="submit">Save</Button>\n</form></div>`;
		expect(lines(src)).toEqual([2]);
	});
	it('a submit in a form that has no wrapper while another form in the file has one', () => {
		const src = `${form('<ActionFooter><Button type="submit">A</Button></ActionFooter>')}\n<form>\n<Button type="submit">B</Button>\n</form>`;
		expect(violationsIn(src)).toHaveLength(1);
	});
});
