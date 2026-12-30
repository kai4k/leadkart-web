import type { HomeDrill } from './home-drill-links.ts';
import type { Tone } from './row-views.ts';

/** One bar of a `MeterList`: a visible label and value, how full it is, and (for an at-risk bucket) its tone. */
export interface Meter {
	id: string;
	label: string;
	/** What is said beside the label ("₹6.9L · 86%"). */
	valueLabel: string;
	value: number;
	max: number;
	tone?: Tone;
	/** A monogram in front (a person). */
	person?: boolean;
	/** The list behind the figure. */
	drill?: HomeDrill;
}
