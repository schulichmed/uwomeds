/** GET /sitemap.xml: the public pages (src/lib/sitemap.ts), with every club page read from the
 *  database signed out, so only what anyone can see is listed. */
import type { APIRoute } from 'astro';
import { createClient } from '@supabase/supabase-js';
import { sitemapPaths, sitemapXml } from '../lib/sitemap';

export const prerender = false;

export const GET: APIRoute = async (ctx) => {
  const env = ctx.locals.runtime?.env;
  let slugs: string[] = [];
  if (env?.SUPABASE_URL && env.SUPABASE_ANON_KEY) {
    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from('clubs').select('slug').eq('archived', false);
    if (error) console.error('sitemap', error.code, error.message);
    else slugs = (data ?? []).map((r: { slug: string }) => r.slug);
  }
  return new Response(sitemapXml(ctx.url.origin, sitemapPaths(slugs)), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
