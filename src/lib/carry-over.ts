/**
 * Progress carry-over from the old MedFriend address (plan Task 29). Shared by the API that
 * stores a payload and the page that merges it into the account.
 */
import { isProgressKey, MAX_ENTRY_CHARS } from './progress-merge';

export const OLD_ORIGIN = 'https://schulichmed.github.io';
export const MAX_PAYLOAD_CHARS = 5_000_000;

/** The origins allowed to post a carry-over (MEDFRIEND_OLD_ORIGIN adds one, for tests). */
export function allowedOrigins(extra?: string): string[] {
  return [OLD_ORIGIN, ...(extra ? extra.split(',').map((s) => s.trim()).filter(Boolean) : [])];
}

/** Only MedFriend's progress keys, each a JSON string that parses and fits one entry.
 *  Returns the parsed entries, or null if nothing usable is left. */
export function cleanPayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isProgressKey(key) || typeof value !== 'string' || value.length > MAX_ENTRY_CHARS) continue;
    try {
      out[key] = JSON.parse(value);
    } catch {
      // a corrupt entry is left behind, not carried
    }
  }
  return Object.keys(out).length ? out : null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
