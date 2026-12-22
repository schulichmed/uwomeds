/**
 * MedFriend's Report button on uwomeds.com (plan Task 28). The deploy points MedFriend's
 * report URL here instead of its public Worker (scripts/prepare-medfriend.mjs).
 *   POST { site, course, block, kind?, qid | lecture+name, reason, note, page, hp }
 *     200 { url }  the GitHub issue (plus { mock } when GITHUB_MODE=mock)
 *     400 a bad report, 401 signed out, 403 blocked or another site, 429 over 20 today,
 *     502 GitHub refused or the token isn't set (MedFriend then offers "Email it instead").
 * The issue carries the question, the reason, the note and the page link: never the
 * reader's name or email.
 */
import type { APIRoute } from 'astro';
import { createServerClient } from '../../../lib/supabase';
import { createIssue, issueBody, issueTitle, validate, type Report } from '../../../lib/medfriend-report';

export const prerender = false;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });

export const POST: APIRoute = async (ctx) => {
  const { request, locals } = ctx;
  const supabase = createServerClient(ctx);
  if (!supabase || !locals.user) return json({ error: 'Sign in first.' }, 401);
  if (!locals.role) return json({ error: 'This account is blocked.' }, 403);

  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin || !/^application\/json\b/.test(request.headers.get('content-type') ?? ''))
    return json({ error: 'Not allowed.' }, 403);

  let report: Report | null = null;
  try {
    const text = await request.text();
    if (text.length <= 6000) report = JSON.parse(text);
  } catch {
    report = null;
  }
  const bad = validate(report);
  if (bad || !report) return json({ error: bad ?? 'not a report' }, 400);

  const { data: allowed, error } = await supabase.rpc('medfriend_report_take');
  if (error) return json({ error: 'Could not send the report.' }, 502);
  if (allowed !== true) return json({ error: 'That is 20 reports today. Try again tomorrow.' }, 429);

  const made = await createIssue(locals.runtime?.env ?? {}, { title: issueTitle(report), body: issueBody(report) });
  if (!made) return json({ error: 'Could not send the report.' }, 502);
  return json(made);
};

export const ALL: APIRoute = () => json({ error: 'Not allowed.' }, 405);
