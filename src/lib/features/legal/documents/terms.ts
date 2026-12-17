import type { LegalDocument } from '../types.ts';

// Draft text: the owner replaces it (O-7). Headings are fixed by the production plan (Task 8); the consent wording in
// "Buying leads" is the spec's (D9), and a purchase is final (D2).
export const terms: LegalDocument = {
	key: 'terms',
	title: 'Terms of service',
	updatedOn: '2026-12-17',
	sections: [
		{
			heading: 'The service',
			paragraphs: [
				'LeadKart is an online service for pharmaceutical PCD companies to run their leads, orders, stock and team, and to buy verified leads. It is provided by [[owner: legal name of the company]].'
			]
		},
		{
			heading: 'Accounts and access',
			paragraphs: [
				'Your company decides who has an account and what each person may do. Keep your password and your sign-in codes to yourself; you are responsible for what is done with your account. Tell us at once if you think someone else has used it.'
			]
		},
		{
			heading: 'Your data',
			paragraphs: [
				'The data your company enters belongs to your company. We hold it to run the service, as the privacy policy says, and we keep business records for as long as the law requires.'
			]
		},
		{
			heading: 'Buying leads',
			paragraphs: [
				'LeadKart verifies every lead it sells on a call. On that call the contact is asked whether LeadKart may share their name, phone and business details with pharmaceutical companies looking for partners, and the answer, who asked and when are recorded. LeadKart sells only contacts who said yes. A company that buys a lead may contact that person only about its pharmaceutical products and partnership, must stop when the person asks, and must not resell or publish the contact.',
				'A purchase is final: a lead once bought is not returned or refunded.'
			]
		},
		{
			heading: 'Acceptable use',
			paragraphs: ['You agree not to:'],
			list: [
				'break the law, or help anyone else break it, with the service;',
				'try to reach data that is not yours, or test the service for weaknesses without our written permission;',
				'send messages to contacts who asked not to be contacted;',
				'copy, resell or publish the leads you buy.'
			]
		},
		{
			heading: 'Fees',
			paragraphs: [
				'Fees for the service and for leads are those shown when you subscribe or buy. Taxes are added as the law requires.'
			]
		},
		{
			heading: 'Liability',
			paragraphs: [
				'We run the service with care but cannot promise it is never interrupted. To the extent the law allows, our liability for any claim is limited to the fees your company paid us in the 12 months before it.'
			]
		},
		{
			heading: 'Ending the service',
			paragraphs: [
				'Your company may stop using the service at any time. We may suspend an account that breaks these terms. Records the law asks us to keep are kept after the service ends.'
			]
		},
		{
			heading: 'Governing law',
			paragraphs: [
				'These terms are governed by the laws of India; the courts of [[owner: city]] have jurisdiction.'
			]
		},
		{
			heading: 'Contact',
			paragraphs: [
				'Questions about these terms: [[owner: contact email]]. Complaints about personal data go to the grievance officer.'
			]
		}
	]
};
