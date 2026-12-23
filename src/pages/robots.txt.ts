/** GET /robots.txt: points search engines at /sitemap.xml and keeps them out of the admin,
 *  sign-in, API and MedFriend pages. Uses the request's own address, so the beta points at
 *  its own sitemap. */
import type { APIRoute } from 'astro';

export const prerender = false;

export const GET: APIRoute = ({ url }) =>
  new Response(
    ['User-agent: *', 'Disallow: /admin/', 'Disallow: /api/', 'Disallow: /login/', 'Disallow: /edit/', 'Disallow: /medfriend/', '', `Sitemap: ${url.origin}/sitemap.xml`, ''].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } },
  );
