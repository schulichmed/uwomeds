/// <reference types="astro/client" />

type Runtime = import('@astrojs/cloudflare').Runtime<Env>;

/** Runtime secrets (Cloudflare Pages secrets in production, `.dev.vars` locally). */
interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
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
    role: import('./lib/auth').AppRole | null;
  }
}
