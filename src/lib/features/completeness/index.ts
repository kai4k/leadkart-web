/**
 * "Complete your data" (workbook importer): what the company's data misses and what that blocks. Other features read
 * only the owner Home's card here, as a loader: the card's chunk is fetched once Home draws it (`LazyComponent`), so
 * none of the feature is on Home's critical path; the page (`/home/complete-your-data`) is in `completeness-screens.ts`. One record's
 * gaps (`MissingFieldsTray`) and what an action stopped by a missing field says (`MissingFieldNote`) are shared
 * feedback pieces (`lib/components/feedback`), worded by `missing-field-copy.ts` beside them.
 */
export const loadCompletenessCard = () => import('./components/CompletenessCard.svelte');
