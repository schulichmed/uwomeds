/** Words as the database counts them (public.election_word_count): runs of non-space. Its own
 *  module so the platform page's word counter doesn't pull server code into the browser. */
export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}
