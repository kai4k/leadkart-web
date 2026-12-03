/**
 * A leaver's leads (ADR 0076), for the Team pages only: the handover panel and the count of what they hold. They are
 * not in the barrel: Orders and Payments read the barrel for the lead picker, and a Svelte component module is never
 * tree-shaken, so a barrel that carried the panel would load it there too.
 */
export { HandoverLeadsPanel, handoverSummaryQuery } from './handover/index.ts';
