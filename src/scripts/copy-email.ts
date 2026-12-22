/** A "Copy" button after every email link on the site (Noor, 2026-12-22). */
const DONE = 'copyReady';

function addButton(a: HTMLAnchorElement) {
  if (a.dataset[DONE] || a.closest('[data-no-copy]')) return;
  const email = decodeURIComponent(a.getAttribute('href')!.slice(7).split('?')[0]);
  if (!email) return;
  a.dataset[DONE] = '1';
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'copy-email';
  b.textContent = 'Copy';
  b.setAttribute('aria-label', `Copy ${email}`);
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Copy failed';
    }
    setTimeout(() => (b.textContent = 'Copy'), 2000);
  });
  a.after(b);
}

function scan(root: ParentNode) {
  root.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]').forEach(addButton);
}

scan(document);
new MutationObserver((changes) => {
  for (const c of changes) c.addedNodes.forEach((n) => n instanceof Element && scan(n.parentNode ?? n));
}).observe(document.body, { childList: true, subtree: true });
