/** Council role mailboxes (2026-12-22): the email-to-role list, its copy in the migration, and
 *  how the site reads several roles at once. */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_ROLES, can, requireRole, type AppRole } from '../../src/lib/auth';
import { COUNCIL_MAILBOXES, mailboxForRole } from '../../src/data/council-mailboxes';
import { COUNCIL } from '../../src/data/council';
import { setsFor } from '../../src/lib/export';

const MIGRATIONS = resolve(__dirname, '../../supabase/migrations');
const rolesOf = (email: string) => COUNCIL_MAILBOXES.find((m) => m.email === email)?.roles ?? null;

describe('council mailboxes', () => {
  it('has the 16 positions, each a unique @uwo.ca address with known roles', () => {
    expect(COUNCIL_MAILBOXES).toHaveLength(16);
    expect(new Set(COUNCIL_MAILBOXES.map((m) => m.email)).size).toBe(16);
    for (const m of COUNCIL_MAILBOXES) {
      expect(m.email).toMatch(/^hippo\.[a-z]+@uwo\.ca$/);
      for (const r of m.roles) expect(APP_ROLES).toContain(r);
      expect(m.roles).not.toContain('student');
    }
  });

  it('leaves out the outside HC Admin address', () => {
    expect(COUNCIL_MAILBOXES.every((m) => m.email.endsWith('@uwo.ca'))).toBe(true);
    expect(COUNCIL_MAILBOXES.map((m) => m.position)).not.toContain('HC Admin');
  });

  it('gives each position the roles it needs', () => {
    expect(rolesOf('hippo.president@uwo.ca')).toEqual(['page_editor', 'elections_manager']);
    expect(rolesOf('hippo.academic@uwo.ca')).toEqual(['research_editor', 'page_editor']);
    expect(rolesOf('hippo.internal@uwo.ca')).toEqual(['calendar_editor', 'page_editor']);
    expect(rolesOf('hippo.finance@uwo.ca')).toEqual(['finance_admin']);
    expect(rolesOf('hippo.clubs@uwo.ca')).toEqual(['community_admin', 'calendar_editor']);
    expect(rolesOf('hippo.comms@uwo.ca')).toEqual(['page_editor', 'calendar_editor']);
    expect(rolesOf('hippo.events@uwo.ca')).toEqual(['calendar_editor']);
    expect(rolesOf('hippo.it@uwo.ca')).toEqual(['site_admin']);
  });

  it('only the President runs elections, and only the IT Director is full admin', () => {
    expect(COUNCIL_MAILBOXES.filter((m) => m.roles.includes('elections_manager')).map((m) => m.email)).toEqual(['hippo.president@uwo.ca']);
    expect(COUNCIL_MAILBOXES.filter((m) => m.roles.includes('site_admin')).map((m) => m.email)).toEqual(['hippo.it@uwo.ca']);
    expect(rolesOf('hippo.it@uwo.ca')).not.toContain('elections_manager');
  });

  it('nobody gets booking admin: bookings stay with Facilities Assistance', () => {
    expect(COUNCIL_MAILBOXES.some((m) => m.roles.includes('booking_admin'))).toBe(false);
  });

  it('matches the migration that seeds the database', () => {
    const file = readdirSync(MIGRATIONS).find((f) => f.endsWith('_council_mailboxes.sql'))!;
    const sql = readFileSync(resolve(MIGRATIONS, file), 'utf8');
    const rows = [...sql.matchAll(/\(\s*(\d+),\s*'([^']+)',\s*'([^']+)',\s*'\{([^}]*)\}'\)/g)]
      .map(([, sort, position, email, roles]) => ({ sort: Number(sort), position, email, roles: roles ? roles.split(',') : [] }));
    // Later migrations that change a mailbox's roles.
    for (const later of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql') && f > file).sort()) {
      const text = readFileSync(resolve(MIGRATIONS, later), 'utf8');
      for (const [, roles, email] of text.matchAll(/update public\.council_mailboxes\s+set roles = '\{([^}]*)\}'\s+where email = '([^']+)'/g)) {
        const row = rows.find((r) => r.email === email)!;
        row.roles = roles ? roles.split(',') : [];
      }
    }
    expect(rows.map(({ position, email, roles }) => ({ position, email, roles }))).toEqual(COUNCIL_MAILBOXES.map(({ position, email, roles }) => ({ position, email, roles })));
    expect(rows.map((r) => r.sort)).toEqual(COUNCIL_MAILBOXES.map((_, i) => i + 1));
  });

  it('gives each position the same fixed page address as the migration', () => {
    const file = readdirSync(MIGRATIONS).find((f) => f.endsWith('_council_positions.sql'))!;
    const sql = readFileSync(resolve(MIGRATIONS, file), 'utf8');
    const slugs = Object.fromEntries([...sql.matchAll(/\(\s*'(hippo\.[a-z]+@uwo\.ca)',\s*'([a-z0-9-]+)'\)/g)].map(([, e, s]) => [e, s]));
    expect(slugs).toEqual(Object.fromEntries(COUNCIL_MAILBOXES.map((m) => [m.email, m.slug])));
    expect(new Set(COUNCIL_MAILBOXES.map((m) => m.slug)).size).toBe(16);
  });

  it('is numbered above every earlier migration', () => {
    const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
    const mine = files.findIndex((f) => f.endsWith('_council_mailboxes.sql'));
    expect(files.slice(mine + 1).every((f) => f > files[mine])).toBe(true);
    expect(files[mine] > '20261222000091_events.sql').toBe(true);
  });
});

describe('mailboxForRole', () => {
  it.each([
    ['President', 'hippo.president@uwo.ca'],
    ['Vice President Finance', 'hippo.finance@uwo.ca'],
    ['VP External Senior', 'hippo.external@uwo.ca'],
    ['VP Finance Jr', 'hippo.finance@uwo.ca'],
    ['VP Communications', 'hippo.comms@uwo.ca'],
    ['VP EDI', 'hippo.edi@uwo.ca'],
    ['IT Director', 'hippo.it@uwo.ca'],
    ['Athletics Director Jr', 'hippo.athletics@uwo.ca'],
    ['USC Representative', 'hippo.usc@uwo.ca'],
    ['Global Health Liaison', 'hippo.ghl@uwo.ca'],
    ['Community Relations Director Jr', 'hippo.clubs@uwo.ca'],
    ['OWeek Coordinator', 'hippo.oweek@uwo.ca'],
    ['Tachycardia Director', 'hippo.tachy@uwo.ca'],
  ])('%s -> %s', (role, email) => expect(mailboxForRole(role)).toBe(email));

  it('gives no mailbox to roles without one', () => {
    expect(mailboxForRole('Social Media Director')).toBeNull();
    expect(mailboxForRole('SGAAC Jr')).toBeNull();
  });

  it('finds a known mailbox for every built-in member it matches', () => {
    const known = new Set(COUNCIL_MAILBOXES.map((m) => m.email));
    for (const m of COUNCIL) {
      const e = mailboxForRole(m.role);
      if (e) expect(known.has(e)).toBe(true);
    }
  });
});

describe('several roles at once', () => {
  const ctx = (roles: AppRole[]) => ({
    url: new URL('https://beta.uwomeds.com/admin/elections/'),
    locals: { user: roles.length ? { id: 'x', email: 'x@uwo.ca' } : null, role: roles[0] ?? null, roles } as App.Locals,
    redirect: (path: string, status = 302) => new Response(null, { status, headers: { Location: path } }),
  });

  it('can() is true for any role held, own or from the mailbox', () => {
    const president = ['student', 'page_editor', 'elections_manager'] as AppRole[];
    expect(can({ roles: president }, 'elections_manager')).toBe(true);
    expect(can({ roles: president }, 'page_editor', 'site_admin')).toBe(true);
    expect(can({ roles: president }, 'site_admin')).toBe(false);
    expect(can({ roles: [] }, 'student')).toBe(false);
  });

  it('the President mailbox opens the elections admin; full admin alone does not', () => {
    expect(requireRole(ctx(['student', 'page_editor', 'elections_manager']), 'elections_manager')).toBeNull();
    expect(requireRole(ctx(['student', 'site_admin']), 'elections_manager')?.status).toBe(403);
    expect(requireRole(ctx(['site_admin']), 'elections_manager')?.status).toBe(403);
  });

  it('a hand-set role still works alongside a mailbox role', () => {
    expect(requireRole(ctx(['booking_admin', 'calendar_editor']), 'booking_admin')).toBeNull();
    expect(requireRole(ctx(['booking_admin', 'calendar_editor']), 'calendar_editor')).toBeNull();
  });

  it('signed out goes to sign-in', () => {
    expect(requireRole(ctx([]), 'elections_manager')?.status).toBe(303);
  });

  it('exports follow every role held', () => {
    expect(setsFor(['student', 'page_editor', 'elections_manager']).map((s) => s.id)).toEqual(['nominations', 'speeches']);
    expect(setsFor(['site_admin']).map((s) => s.id)).not.toContain('nominations');
  });
});
