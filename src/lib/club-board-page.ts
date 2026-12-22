/**
 * The shared start of the club dashboard and task board pages: sign-in, the club, and whether
 * the reader is on its board (any exec in the club sheet, a helper, or a club admin). Posts are applied here
 * and answered with a redirect, so a reload never posts twice.
 */
import type { AstroGlobal } from 'astro';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireUser } from './auth';
import { academicYear, applyBoardAction, ensureSteps } from './club-board';
import { boardAccess, getClub, type ClubDetail } from './clubs';
import { createServerClient } from './supabase';

export type BoardPage =
  | { state: 'response'; response: Response }
  | { state: 'failed' | 'missing' }
  | { state: 'forbidden'; club: ClubDetail }
  | {
      state: 'ok';
      club: ClubDetail & { id: string };
      supabase: SupabaseClient;
      year: string;
      errors: string[];
      /** Execs and club admins add and remove helpers. */
      manageHelpers: boolean;
      /** Roster editors and club admins edit the public club page. */
      editPage: boolean;
    };

export async function openBoardPage(Astro: AstroGlobal): Promise<BoardPage> {
  Astro.response.headers.set('Cache-Control', 'private, no-store');
  const signedOut = requireUser(Astro);
  if (signedOut) return { state: 'response', response: signedOut };

  const supabase = createServerClient(Astro);
  const slug = Astro.params.slug ?? '';
  let club: ClubDetail | null = null;
  try {
    club = supabase ? await getClub(supabase, slug) : null;
  } catch (err) {
    console.error(err);
    Astro.response.status = 503;
    return { state: 'failed' };
  }
  if (!supabase || !club?.id) {
    Astro.response.status = 404;
    return { state: 'missing' };
  }
  const access = await boardAccess(supabase, club.id);
  if (!access.member) {
    Astro.response.status = 403;
    return { state: 'forbidden', club };
  }

  const year = academicYear();
  const clubWithId = { ...club, id: club.id };
  let errors: string[] = [];
  try {
    if (Astro.request.method === 'POST') {
      const form = await Astro.request.formData();
      const result = await applyBoardAction(supabase, club.id, year, form);
      if (!result.errors.length) {
        const back = new URL(Astro.url);
        back.search = `?ok=${encodeURIComponent(String(form.get('action') ?? ''))}`;
        back.hash = String(form.get('return') ?? '').replace(/[^a-z0-9-]/gi, '');
        return { state: 'response', response: Astro.redirect(back.pathname + back.search + back.hash, 303) };
      }
      errors = result.errors;
      Astro.response.status = 400;
    }
    await ensureSteps(supabase, club.id, year);
  } catch (err) {
    console.error(err);
    Astro.response.status = 503;
    return { state: 'failed' };
  }
  return { state: 'ok', club: clubWithId, supabase, year, errors, manageHelpers: access.manageHelpers, editPage: access.editPage };
}
