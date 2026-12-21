/** The demo's roster page moved to /admin/clubs/ (plan Task 7). */
import type { APIRoute } from 'astro';

export const prerender = false;
export const GET: APIRoute = ({ redirect }) => redirect('/admin/clubs/', 301);
