/** Site emails (plan Task 8), sent through Brevo's API from noreply@uwomeds.com, the only
 *  domain authenticated in Brevo. Most staff notices are link-only; booking requests carry every entry (Noor, 2026-12-22).
 *
 *  MAIL_MODE:
 *  - unset: Brevo, when BREVO_API_KEY is set; without the key, log and send nothing.
 *  - `supabase-only`: log and send nothing (a beta that must not email anyone).
 *  - `mailpit`: the local Supabase stack's Mailpit inbox (CI and local e2e tests). */

export interface MailEnv {
  BREVO_API_KEY?: string;
  MAIL_MODE?: string;
  MAILPIT_URL?: string;
}

export interface MailMessage {
  to: string[];
  cc?: string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export const SENDER = { name: 'Hippocratic Council', email: 'noreply@uwomeds.com' } as const;
export const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

export type MailResult = 'sent' | 'skipped';

/** Sends one email. A refused send throws; nothing to send (or no mail set up) returns 'skipped'. */
export async function sendMail(env: MailEnv, msg: MailMessage, fetchImpl: typeof fetch = fetch): Promise<MailResult> {
  const to = [...new Set(msg.to.map((e) => e.trim()).filter(Boolean))];
  const cc = [...new Set((msg.cc ?? []).map((e) => e.trim()).filter((e) => e && !to.includes(e)))];
  if (!to.length) return 'skipped';

  if (env.MAIL_MODE === 'mailpit') {
    const base = (env.MAILPIT_URL || 'http://127.0.0.1:54324').replace(/\/$/, '');
    const res = await fetchImpl(`${base}/api/v1/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: SENDER.email, Name: SENDER.name },
        To: to.map((Email) => ({ Email })),
        ...(cc.length ? { Cc: cc.map((Email) => ({ Email })) } : {}),
        ...(msg.replyTo ? { ReplyTo: [{ Email: msg.replyTo }] } : {}),
        Subject: msg.subject,
        Text: msg.text,
        ...(msg.html ? { HTML: msg.html } : {}),
      }),
    });
    if (!res.ok) throw new Error(`mailpit refused the email (${res.status})`);
    return 'sent';
  }

  if (env.MAIL_MODE === 'supabase-only' || !env.BREVO_API_KEY) {
    // No addresses or text in the log: only that a send was skipped.
    console.log(`mail skipped (${env.MAIL_MODE === 'supabase-only' ? 'MAIL_MODE=supabase-only' : 'no BREVO_API_KEY'}): ${to.length + cc.length} recipient(s)`);
    return 'skipped';
  }

  const res = await fetchImpl(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: SENDER,
      to: to.map((email) => ({ email })),
      ...(cc.length ? { cc: cc.map((email) => ({ email })) } : {}),
      ...(msg.replyTo ? { replyTo: { email: msg.replyTo } } : {}),
      subject: msg.subject,
      textContent: msg.text,
      ...(msg.html ? { htmlContent: msg.html } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Brevo refused the email (${res.status})`);
  return 'sent';
}
