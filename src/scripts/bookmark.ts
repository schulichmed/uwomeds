/**
 * Footer "Bookmark this site" (Noor, 2026-12-22). Browsers don't let a page add a bookmark itself,
 * so on phones it opens the share sheet (which has Add Bookmark / Add to Home Screen), and on a
 * computer it shows the bookmark shortcut for that browser.
 */
const button = document.querySelector<HTMLButtonElement>('[data-bookmark]');
const tip = document.querySelector<HTMLElement>('[data-bookmark-tip]');

function shortcutTip(): string {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform) || /Mac OS X/.test(navigator.userAgent);
  return `Press ${mac ? '\u2318 Command + D' : 'Ctrl + D'} to bookmark Schulich Meds.`;
}

button?.addEventListener('click', async () => {
  const home = new URL('/', location.href).href;
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Schulich Meds', url: home });
      return;
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
    }
  }
  if (!tip) return;
  tip.textContent = touch
    ? 'Open your browser menu or Share button, then choose Add Bookmark or Add to Home Screen.'
    : shortcutTip();
  tip.hidden = false;
});
