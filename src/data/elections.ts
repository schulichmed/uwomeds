/** Starting text for a new election on /admin/elections/, from the Elections By-law (By-law #1,
 *  approved by council 2024-02-07). The President edits it for each election. */
export const DEFAULT_RULES = `- President candidates may submit a platform of up to 700 words and a recorded speech of up to 4 minutes.
- Vice-President candidates may submit a platform of up to 500 words and a recorded speech of up to 3 minutes.
- All other candidates may submit a platform of up to 300 words and a recorded speech of up to 2 minutes.
- Each nomination needs a nominator and a seconder: two other students who can vote in this election. A student may nominate or second only one candidate for each position.
- Speeches are audio recordings only: no video or special effects. Platforms have no headshots or photos.
- Your platform and speech are your only campaigning. No social media, class emails, posters, class announcements or gifts. Negative campaigning leads to disqualification.
- You may run for several positions, but you may hold only one voting position on council.
- Late nominations, platforms and speeches are not accepted.
- Voting is by ranked ballot. A candidate needs more than half the votes to be elected, including a candidate running unopposed.
- Every candidate must read the Elections By-law before nominating themselves.`;

export const DEFAULT_INTRO =
  'The Hippocratic Council is holding elections. Read the positions, timeline and rules below, then nominate yourself while nominations are open.';

/** The documents every election starts with, kept in the site at /documents/elections/. */
export const ELECTION_DOCUMENTS = [
  { title: 'Elections By-law', path: '/documents/elections/elections-bylaw.docx' },
  { title: 'Terms of reference (Fall 2025 election)', path: '/documents/elections/terms-of-reference-fall-2025.docx' },
  { title: 'Platform template: President (700 words)', path: '/documents/elections/platform-template-president.docx' },
  { title: 'Platform template: Vice-President (500 words)', path: '/documents/elections/platform-template-vp.docx' },
  { title: 'Platform template: other positions (300 words)', path: '/documents/elections/platform-template-other.docx' },
] as const;

export const DEFAULT_RESOURCES = ELECTION_DOCUMENTS.map((d) => `- [${d.title}](${d.path})`).join('\n');
