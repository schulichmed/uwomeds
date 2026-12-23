/**
 * MedFriend's Western-only sets on uwomeds.com (the Course Modules questions, one file per
 * block, and the class ECGs). They live in the private Storage bucket `medfriend-gated`
 * (supabase/migrations/20261223000241_medfriend_gated.sql), never in a repo, and reach the
 * page through /api/medfriend/gated/ and public/medfriend-account.js.
 */
import { isAllowedEmail, normaliseEmail } from './email-domain';

export const GATED_BUCKET = 'medfriend-gated';

/** A block's slug as MedFriend names it (b1, cardio, ecg): also its file name, minus .json. */
export function isGatedBlock(block: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,31}$/.test(block);
}

export const gatedFile = (block: string) => `${block}.json`;

/** The same rule as the bucket's policy: signed in, not blocked, on a Western address.
 *  The database decides; this only spares it requests it would refuse. */
export function canReadGated(user: { email: string } | null, role: string | null): boolean {
  return !!user && !!role && isAllowedEmail(normaliseEmail(user.email));
}
