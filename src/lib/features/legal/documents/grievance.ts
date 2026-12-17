import type { LegalDocument } from '../types.ts';

// The officer's details are the owner's to fill (O-7); a production build refuses to ship while a placeholder remains.
export const grievance: LegalDocument = {
	key: 'grievance',
	title: 'Grievance officer',
	updatedOn: '2026-12-17',
	sections: [
		{
			heading: 'Who to write to',
			paragraphs: [
				'Complaints about LeadKart, or about how it handles your personal data, go to our grievance officer:'
			],
			list: [
				'Name: [[owner: full name]]',
				'Designation: [[owner: designation]]',
				'Email: [[owner: email]]',
				'Phone: [[owner: phone]]',
				'Address: [[owner: postal address]]'
			]
		},
		{
			heading: 'What happens next',
			paragraphs: [
				'We answer a complaint within 30 days. Tell us your name, how to reach you and what the complaint is about; never send a password or a sign-in code.'
			]
		}
	]
};
