import { z } from 'zod';
import { createFormSurface } from '#lib/components/form/form-surface.svelte.ts';

/**
 * A form surface (no DOM) over a reactive `open` flag, run in its own effect root. `state.rev` stands for a caller whose
 * props are rebuilt while the surface is open (a refetch hands it a new object): the source reads it, so every bump
 * hands the surface new function identities and a new `initial`, with `open` unchanged. `onSubmit` answers `secret`.
 */
export function openSurface(initialOpen = true) {
	const schema = z.object({ name: z.string(), password: z.string() });
	const state = $state({ open: initialOpen, rev: 0 });
	let surface!: ReturnType<typeof createFormSurface<typeof schema, string>>;
	const dispose = $effect.root(() => {
		surface = createFormSurface<typeof schema, string>(() => {
			void state.rev;
			return {
				open: state.open,
				onOpenChange: (o: boolean) => (state.open = o),
				schema,
				initial: () => ({ name: 'Asha', password: '' }),
				onSubmit: () => Promise.resolve('secret'),
				closeOnSuccess: false
			};
		});
	});
	return { state, surface, dispose };
}
