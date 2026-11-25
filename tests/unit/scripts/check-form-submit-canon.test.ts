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
	it('a submit in a form that has no wrapper while another form in the file has one', () => {
		const src = `${form('<ActionFooter><Button type="submit">A</Button></ActionFooter>')}\n${form('<Button type="submit">B</Button>')}`;
		expect(violationsIn(src)).toHaveLength(1);
	});
});
