/** The old club directory (`/clubs_directory/` and `/clubs_directory/<club>/`). A club that
 *  is on the new site goes to its page (301); anything else to the directory (302, so a club
 *  added later is still found). */
import type { APIRoute } from 'astro';
import { getClub } from '../../lib/clubs';
import { oldClubSlug } from '../../lib/old-addresses';
import { createServerClient } from '../../lib/supabase';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const slug = oldClubSlug(ctx.params.rest);
  if (slug) {
    try {
      const club = await getClub(createServerClient(ctx), slug);
      if (club) return ctx.redirect(`/clubs/${slug}/`, 301);
    } catch (err) {
      console.error(err);
    }
  }
  return ctx.redirect('/clubs/', slug ? 302 : 301);
};
