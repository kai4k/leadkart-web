/**
 * The company side of email-change requests, for the Approvals app only: the list of the caller's requests and one
 * request read by its id, decided through the company routes. LeadKart staff's queue (the People app) reads neither
 * (`staff.ts`), so neither is in the barrel, which both apps read.
 */
export { emailChangeList } from './queries';
export { default as EmailChangeDetail } from './components/EmailChangeDetail.svelte';
