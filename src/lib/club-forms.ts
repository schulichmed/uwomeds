/** Club forms (Noor, 2026-12-21): the new club proposal and the yearly transition report.
 *  Both replace council Google Forms and documents. Exec lists are typed one per line as
 *  "Name, email, campus" (the same shape as the club sheet), read leniently: the email is
 *  whatever looks like one, the campus is London, Windsor or Both if given, the rest is the
 *  name. */

export type FormCampus = 'london' | 'windsor' | 'both';
export const FORM_CAMPUS_LABEL: Record<FormCampus, string> = { london: 'London', windsor: 'Windsor', both: 'Both campuses' };

export interface ExecLine {
  name: string;
  email: string;
  campus: FormCampus | null;
}

export type Errors = Record<string, string>;

const EMAIL = /[^\s<>(),;]+@[^\s<>(),;]+\.[^\s<>(),;]+/;

function campusOf(text: string): FormCampus | null {
  const t = text.toLowerCase();
  if (/\bboth\b|\bb\b/.test(t)) return 'both';
  if (/\blondon\b|\bl\b/.test(t)) return 'london';
  if (/\bwindsor\b|\bw\b/.test(t)) return 'windsor';
  return null;
}

/** One exec per line (or separated by ";"). Lines with no email are reported by number. */
export function parseExecLines(text: string): { execs: ExecLine[]; bad: number[] } {
  const execs: ExecLine[] = [];
  const bad: number[] = [];
  text
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .forEach((line, i) => {
      if (!line) return;
      const m = line.match(EMAIL);
      if (!m) { bad.push(i + 1); return; }
      const email = m[0].toLowerCase();
      let rest = line.slice(0, m.index) + ' ' + line.slice((m.index ?? 0) + m[0].length);
      let campus: FormCampus | null = null;
      // The old Google Form's shape: Name <email> (campus).
      const paren = rest.match(/\(([^)]*)\)/);
      if (paren && campusOf(paren[1])) {
        campus = campusOf(paren[1]);
        rest = rest.replace(paren[0], ' ');
      }
      const parts = rest.replace(/[<>()]/g, ' ').split(',').map((p) => p.trim()).filter(Boolean);
      if (!campus && parts.length > 1) {
        campus = campusOf(parts[parts.length - 1]);
        if (campus) parts.pop();
      }
      const name = parts.join(' ').replace(/\s+/g, ' ').trim();
      if (!name) { bad.push(i + 1); return; }
      execs.push({ name: name.slice(0, 200), email: email.slice(0, 254), campus });
    });
  return { execs, bad };
}

export function execLinesText(execs: readonly ExecLine[]): string {
  return execs.map((e) => [e.name, e.email, e.campus ? FORM_CAMPUS_LABEL[e.campus].replace(' campuses', '') : ''].filter(Boolean).join(', ')).join('\n');
}

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const campusField = (v: string): FormCampus | null => (v === 'london' || v === 'windsor' || v === 'both' ? v : null);

function needText(f: FormData, k: string, max: number, errors: Errors, label: string): string {
  const v = str(f, k);
  if (!v) errors[k] = `Please answer: ${label}.`;
  else if (v.length > max) errors[k] = `${label} can be at most ${max} characters (now ${v.length}).`;
  return v;
}

function execField(f: FormData, k: string, min: number, errors: Errors, label: string): ExecLine[] {
  const { execs, bad } = parseExecLines(str(f, k));
  if (bad.length) errors[k] = `${label}: line ${bad.join(', ')} needs a name and an email.`;
  else if (execs.length < min) errors[k] = min === 1 ? `${label}: add at least one person.` : `${label}: add at least ${min} people.`;
  return execs;
}

// ---- New club proposal ----

export interface ProposalInput {
  name: string;
  campus: FormCampus | null;
  execs: ExecLine[];
  mandate: string;
  planned_events: string;
  edid: string;
  collects_fees: boolean | null;
  fee_details: string;
  short_description: string;
  mission: string;
  managers: ExecLine[];
  policy_read: boolean;
}

export function parseProposal(f: FormData): { input: ProposalInput; errors: Errors; raw: Record<string, string> } {
  const errors: Errors = {};
  const name = needText(f, 'name', 200, errors, 'Club name');
  const campus = campusField(str(f, 'campus'));
  if (!campus) errors.campus = 'Please choose a campus.';
  const execs = execField(f, 'execs', 2, errors, 'Club executives');
  const mandate = needText(f, 'mandate', 5000, errors, 'Club mandate');
  const planned_events = needText(f, 'planned_events', 5000, errors, 'Planned events');
  const edid = needText(f, 'edid', 5000, errors, 'EDID statement');
  const fees = str(f, 'collects_fees');
  const collects_fees = fees === 'yes' ? true : fees === 'no' ? false : null;
  if (collects_fees === null) errors.collects_fees = 'Please say whether the club will collect fees.';
  const fee_details = str(f, 'fee_details');
  if (collects_fees && !fee_details) errors.fee_details = 'Please give the fee amount and what the money is for.';
  if (fee_details.length > 2000) errors.fee_details = 'Fee details can be at most 2000 characters.';
  const short_description = needText(f, 'short_description', 150, errors, 'Short description');
  const mission = needText(f, 'mission', 1500, errors, 'Mission statement');
  const managers = execField(f, 'managers', 1, errors, 'Webpage managers');
  const policy_read = f.get('policy_read') === 'on';
  if (!policy_read) errors.policy_read = 'Please confirm you have read the Clubs Policy.';
  const raw = Object.fromEntries(['name', 'execs', 'mandate', 'planned_events', 'edid', 'fee_details', 'short_description', 'mission', 'managers'].map((k) => [k, str(f, k)]));
  return {
    input: { name, campus, execs, mandate, planned_events, edid, collects_fees, fee_details, short_description, mission, managers, policy_read },
    errors,
    raw,
  };
}

// ---- Transition report ----

export interface TransitionInput {
  continuing: boolean | null;
  campus: FormCampus | null;
  current_execs: ExecLine[];
  incoming_execs: ExecLine[];
  maintainer_name: string;
  maintainer_email: string;
  members: number | null;
  has_advisor: boolean | null;
  advisor: string;
  events_held: number | null;
  first_event: string;
  second_event: string;
  allocated_budget: string;
  money_spent: string;
}

export const TRANSITION_DOC_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export function checkTransitionDoc(file: File | null): string | null {
  if (!file) return "Please attach your club's transition document.";
  if (!TRANSITION_DOC_TYPES[file.type]) return 'The transition document must be a PDF or Word file.';
  if (file.size > MAX_DOC_BYTES) return 'The transition document must be 10 MB or smaller.';
  return null;
}

export function parseTransition(f: FormData): { input: TransitionInput; errors: Errors; raw: Record<string, string> } {
  const errors: Errors = {};
  const cont = str(f, 'continuing');
  const continuing = cont === 'yes' ? true : cont === 'no' ? false : null;
  if (continuing === null) errors.continuing = 'Please say whether the club continues next year.';
  const campus = campusField(str(f, 'campus'));
  if (!campus) errors.campus = 'Please choose a campus.';
  const current_execs = execField(f, 'current_execs', 1, errors, 'Current execs');
  const incoming_execs = continuing === false ? parseExecLines(str(f, 'incoming_execs')).execs : execField(f, 'incoming_execs', 1, errors, 'Incoming execs');
  const maintainerLine = parseExecLines(str(f, 'maintainer'));
  const maintainer = maintainerLine.execs[0];
  if (continuing !== false && (!maintainer || maintainerLine.bad.length)) errors.maintainer = 'Please give the webpage manager as "Name, email".';
  const membersText = str(f, 'members');
  const members = /^\d{1,6}$/.test(membersText) ? Number(membersText) : null;
  if (members === null) errors.members = 'Please give the number of members as a whole number.';
  const adv = str(f, 'has_advisor');
  const has_advisor = adv === 'yes' ? true : adv === 'no' ? false : null;
  if (has_advisor === null) errors.has_advisor = 'Please say whether you have a faculty advisor.';
  const advisor = str(f, 'advisor').slice(0, 300);
  if (has_advisor && !advisor) errors.advisor = "Please give your faculty advisor's name.";
  const eventsText = str(f, 'events_held');
  const events_held = /^(10|[0-9])$/.test(eventsText) ? Number(eventsText) : null;
  if (events_held === null) errors.events_held = 'Please choose how many events you held.';
  const first_event = needText(f, 'first_event', 500, errors, 'First event');
  const second_event = needText(f, 'second_event', 500, errors, 'Second event');
  const allocated_budget = needText(f, 'allocated_budget', 200, errors, 'Allocated budget');
  const money_spent = needText(f, 'money_spent', 200, errors, 'Money spent');
  const raw = Object.fromEntries(['current_execs', 'incoming_execs', 'maintainer', 'members', 'advisor', 'first_event', 'second_event', 'allocated_budget', 'money_spent'].map((k) => [k, str(f, k)]));
  return {
    input: {
      continuing, campus, current_execs, incoming_execs,
      maintainer_name: maintainer?.name ?? '', maintainer_email: maintainer?.email ?? '',
      members, has_advisor, advisor, events_held, first_event, second_event, allocated_budget, money_spent,
    },
    errors,
    raw,
  };
}

/** The academic year a date falls in, Toronto time, starting September 1: "2026-27". */
export function academicYear(at = new Date()): string {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit' })
    .format(at).split('-').map(Number);
  const start = m >= 9 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** A club web address from its name: "Surgery Interest Group (SIG)" becomes "surgery-interest-group-sig". */
export function slugFromName(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}

/** Clubs whose transition report was applied this year, by name, sorted. Applying an exec
 *  spreadsheet replaces every club's page editor (and the listed clubs' execs), so the upload
 *  preview warns about these before it overwrites them. */
export function appliedClubNames(applied: { club_id: string }[], clubName: Map<string, string>): string[] {
  return [...new Set(applied.map((r) => clubName.get(r.club_id)).filter((n): n is string => !!n))].sort((a, b) => a.localeCompare(b));
}
