import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { formInRoot } from '../helpers/form-root.svelte.ts';
import { ValidationError } from '#lib/api/api-errors.ts';

/** A real <form> with the controls it "renders", as the submit event's currentTarget. */
function formWith(names: string[]) {
	const el = document.createElement('form');
	for (const name of names) {
		const input = document.createElement('input');
		input.name = name;
		el.append(input);
	}
	document.body.append(el);
	return { preventDefault: vi.fn(), currentTarget: el } as unknown as SubmitEvent;
}

const schema = z.object({
	name: z.string().min(2, 'form.tooShort'),
	hidden: z.string().min(1, 'form.required')
});
const GENERIC = 'The request was not accepted. Check the values and try again.';

describe('useForm never refuses silently', () => {
	it('a client failure on a field the form does not render says so in the banner', async () => {
		const { form } = formInRoot(schema, { name: 'Asha', hidden: '' });
		await form.submit(formWith(['name']), vi.fn());
		expect(form.bannerError).toBe(GENERIC);
	});

	it('a client failure on a rendered field adds no banner (the field says it)', async () => {
		const { form } = formInRoot(schema, { name: 'A', hidden: 'x' });
		await form.submit(formWith(['name', 'hidden']), vi.fn());
		expect(form.errors.name).toBeDefined();
		expect(form.bannerError).toBeNull();
	});

	it('a root-level error (an unknown key of a strict schema) reaches the banner', async () => {
		const strict = z.object({ name: z.string() }).strict();
		// @ts-expect-error a value the schema does not name
		const { form } = formInRoot(strict, { name: 'Asha', extra: 1 });
		await form.submit(formWith(['name']), vi.fn());
		expect(form.bannerError).toBe(GENERIC);
	});

	// FWR-I1: one mechanism for a refused line, client and server: under the list and under that line (`lines.<i>`)
	describe('a refused line of a list', () => {
		const lines = z.object({
			lines: z.array(z.object({ qty: z.number().min(1, 'form.required') })).min(1, 'form.required')
		});

		it("the schema's refusal of a line keeps which line: under the list and under the line, no banner", async () => {
			const { form } = formInRoot(lines, { lines: [{ qty: 2 }, { qty: 0 }] });
			await form.submit(formWith(['lines']), vi.fn());
			expect(form.errors['lines.1']).toBeDefined();
			expect(form.errors.lines).toBe(form.errors['lines.1']);
			expect(form.errors['lines.0']).toBeUndefined();
			expect(form.bannerError).toBeNull();
		});

		it("Go's refusal of a line (as onLines puts it) is shown with the list: no banner", async () => {
			const { form } = formInRoot(lines, { lines: [{ qty: 2 }] });
			const refuse = vi
				.fn()
				.mockRejectedValue(
					new ValidationError({ lines: 'too_large', 'lines.0': 'too_large' }, 422)
				);
			await form.submit(formWith(['lines']), refuse);
			expect(form.errors['lines.0']).toBeDefined();
			expect(form.bannerError).toBeNull();
		});

		it('a line of a list the form does not render still reaches the banner', async () => {
			const { form } = formInRoot(lines, { lines: [{ qty: 0 }] });
			await form.submit(formWith([]), vi.fn());
			expect(form.bannerError).toBe(GENERIC);
		});

		it('leaving the list after the line is fixed clears both (blur validation, FWR-M6)', async () => {
			const { form } = formInRoot(lines, { lines: [] }, { validateOn: 'blur' });
			await form.submit(formWith(['lines']), vi.fn());
			expect(form.errors.lines).toBeDefined();
			expect(form.errors['lines.0']).toBeUndefined();
			// a line is added (the adder is inside the list): leaving it checks the list and its lines
			form.values.lines = [{ qty: 2 }];
			form.validateField('lines');
			expect(form.errors.lines).toBeUndefined();
			form.values.lines = [{ qty: 2 }, { qty: 0 }];
			form.validateField('lines');
			expect(form.errors['lines.1']).toBeDefined();
			expect(form.errors.lines).toBe(form.errors['lines.1']);
			form.values.lines[1]!.qty = 3;
			form.clearIfValid('lines');
			expect(form.errors['lines.1']).toBeUndefined();
			expect(form.errors.lines).toBeUndefined();
		});
	});

	it('the server branch uses the same rule: a field not rendered reaches the banner', async () => {
		const { form } = formInRoot(schema, { name: 'Asha', hidden: 'x' });
		const refuse = vi.fn().mockRejectedValue(new ValidationError({ hidden: 'too_long' }, 422));
		await form.submit(formWith(['name']), refuse);
		expect(form.bannerError).toBe(GENERIC);
		expect(form.errors.hidden).toBeUndefined();
	});
});
