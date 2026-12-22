/// <reference types="astro/client" />

type Runtime = import('@astrojs/cloudflare').Runtime<Env>;

/** Runtime secrets (Cloudflare Pages secrets in production, `.dev.vars` locally). */
interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** Brevo API key for site emails (plan Task 8). Without it, site emails are skipped. */
  BREVO_API_KEY?: string;
  /** `supabase-only` sends no site emails; `mailpit` sends them to the local Mailpit (tests). */
  MAIL_MODE?: string;
  /** Mailpit's address in `mailpit` mode; defaults to the local Supabase stack's. */
  MAILPIT_URL?: string;
  /** Cloudflare Turnstile for the contact form (plan Task 13). The site key is public. */
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  /** `mock` opens no GitHub issues (tests). */
  GITHUB_MODE?: string;
  /** owner/name of MedFriend's repo; defaults to schulichmed/preclerkship. */
  MEDFRIEND_REPO?: string;
  /** Fine-grained token: Issues write on MedFriend's repo only (plan Task 28). */
  MEDFRIEND_ISSUES_TOKEN?: string;
  /** Extra origin allowed to post a progress carry-over (tests only). */
  MEDFRIEND_OLD_ORIGIN?: string;
}

declare namespace App {
  interface Locals extends Runtime {
    user: { id: string; email: string } | null;
    /** The account's own role; null when signed out or blocked. */
    role: import('./lib/auth').AppRole | null;
    /** Every role it holds: its own first, then its council mailbox's. Empty when signed out or blocked. */
    roles: import('./lib/auth').AppRole[];
  }
}
