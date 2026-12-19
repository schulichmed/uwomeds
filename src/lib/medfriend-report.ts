/**
 * MedFriend reader reports (plan Task 28), ported from MedFriend's report Worker
 * (schulichmed/preclerkship, tools/report-worker/worker.js). The issue's fenced block is what
 * that repo's report-to-pr.yml parses, so its shape must match the Worker's exactly.
 * COURSES and REASONS are repeated in MedFriend's portal.js and tools/report_to_pr.py.
 * Nothing about the reader (name, email, account) ever goes into the issue.
 */

export const COURSES = ['fom', 'pom1', 'pom2', 't2c'];
export const REASONS: Record<string, string[]> = {
  question: ['wrong-key', 'explanation', 'typo', 'misfiled', 'outdated', 'other'],
  note: ['wrong', 'missing', 'typo', 'misfiled', 'outdated', 'other'],
};
export const REPORTS_PER_DAY = 20;

export interface Report {
  site?: unknown;
  course?: unknown;
  block?: unknown;
  kind?: unknown;
  qid?: unknown;
  lecture?: unknown;
  name?: unknown;
  reason?: unknown;
  note?: unknown;
  page?: unknown;
  hp?: unknown;
}

export function kindOf(r: Report): string {
  return r.kind === undefined ? 'question' : String(r.kind);
}

/** null when the report is fine, otherwise a short reason. */
export function validate(r: Report | null): string | null {
  if (!r || typeof r !== 'object') return 'not a report';
  if (r.site !== 'preclerkship') return 'wrong site';
  if (typeof r.course !== 'string' || !COURSES.includes(r.course)) return 'unknown course';
  if (typeof r.block !== 'string' || !/^[a-z0-9]{1,12}$/.test(r.block)) return 'bad block';
  const kind = kindOf(r);
  if (!REASONS[kind]) return 'unknown kind';
  if (kind === 'question') {
    if (typeof r.qid !== 'string' || !/^[A-Za-z0-9-]{3,80}$/.test(r.qid)) return 'bad qid';
  } else {
    if (typeof r.lecture !== 'string' || !/^[A-Za-z0-9.-]{3,80}$/.test(r.lecture)) return 'bad lecture';
    // eslint-disable-next-line no-control-regex
    if (typeof r.name !== 'string' || r.name.length > 200 || /[\u0000-\u001f\u007f]/.test(r.name)) return 'bad name';
  }
  if (typeof r.reason !== 'string' || !REASONS[kind].includes(r.reason)) return 'unknown reason';
  const note = typeof r.note === 'string' ? r.note.trim() : '';
  if (note.length < 3) return 'note too short';
  if (note.length > 2000) return 'note too long';
  if (typeof r.page !== 'string' || r.page.length > 300) return 'bad page';
  if (r.hp) return 'refused'; // the honeypot field, which only a bot fills
  return null;
}

/** Keep the fence whole and stop @mentions pinging people from the token owner's account. */
export function defuse(s: string): string {
  return s.replace(/```/g, '`\u200b`\u200b`').replace(/@(?=[A-Za-z0-9])/g, '@\u200b');
}

/** The page link, kept only if it is a MedFriend page (on either address). */
export function cleanPage(page: string): string {
  try {
    const u = new URL(page);
    const ok =
      (u.protocol === 'https:' || u.protocol === 'http:') &&
      (u.pathname.startsWith('/medfriend/') || (u.hostname === 'schulichmed.github.io' && u.pathname.startsWith('/preclerkship/')));
    return ok ? `${u.origin}${u.pathname}` : '';
  } catch {
    return '';
  }
}

export function issueBody(r: Report): string {
  const note = kindOf(r) === 'note';
  const what = note ? ['kind: note', `lecture: ${r.lecture}`, `name: ${defuse(String(r.name))}`] : [`qid: ${r.qid}`];
  const thing = note ? 'note' : 'question';
  return [
    '```report',
    `course: ${r.course}`,
    `block: ${r.block}`,
    ...what,
    `reason: ${r.reason}`,
    `page: ${cleanPage(String(r.page))}`,
    '```',
    '',
    '### What is wrong',
    defuse(String(r.note).trim()),
    '',
    `_Sent from the Report button on the ${thing}. The Action opens a pull request that flags the ${thing} with this report._`,
  ].join('\n');
}

export function issueTitle(r: Report): string {
  return `Report: ${kindOf(r) === 'note' ? `${r.lecture} note` : r.qid} (${r.reason})`;
}

export interface IssueEnv {
  GITHUB_MODE?: string;
  MEDFRIEND_REPO?: string;
  MEDFRIEND_ISSUES_TOKEN?: string;
}

/** Open the issue. GITHUB_MODE=mock (tests, or before the token exists) opens nothing and
 *  returns what would have been sent. */
export async function createIssue(
  env: IssueEnv,
  issue: { title: string; body: string },
  doFetch: typeof fetch = fetch,
): Promise<{ url: string; mock?: { title: string; body: string } } | null> {
  if (env.GITHUB_MODE === 'mock') return { url: 'https://github.com/example/medfriend/issues/0', mock: issue };
  const repo = env.MEDFRIEND_REPO || 'schulichmed/preclerkship';
  if (!env.MEDFRIEND_ISSUES_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return null;
  const res = await doFetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.MEDFRIEND_ISSUES_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'uwomeds-medfriend-report',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...issue, labels: ['report'] }),
  });
  if (!res.ok) return null;
  const made = (await res.json()) as { html_url?: string };
  return made.html_url ? { url: made.html_url } : null;
}
