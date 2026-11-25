import { createContext } from 'svelte';

export type StepperVariant = 'line' | 'stones';

export interface StepperContext {
	readonly variant: StepperVariant;
	/** Stones only: when set, a step with a `stepKey` is a button that calls it. */
	readonly onselect?: (stepKey: string) => void;
}

/** The root hands its look and its select handler to every step, so a step repeats neither. */
export const [getStepperContext, setStepperContext] = createContext<StepperContext>();
