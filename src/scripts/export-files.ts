/** The export page's "Download files" buttons: ask the site for the year's files (10-minute
 *  links), fetch each one, and save them as one zip, all in the browser. */
import { makeZip, safeZipNames } from '../lib/zip';

interface Listing { files: { name: string; url: string }[]; zip: string }

async function download(btn: HTMLButtonElement): Promise<void> {
  const status = document.getElementById(btn.dataset.status ?? '') as HTMLElement | null;
  const say = (t: string) => { if (status) status.textContent = t; };
  btn.disabled = true;
  try {
    say('Finding the files...');
    const res = await fetch(btn.dataset.files ?? '', { credentials: 'same-origin' });
    if (!res.ok) throw new Error(String(res.status));
    const list = (await res.json()) as Listing;
    if (!list.files.length) { say('No files for this year.'); return; }
    const names = safeZipNames(list.files.map((f) => f.name));
    const entries = [];
    for (let i = 0; i < list.files.length; i++) {
      say(`Downloading ${i + 1} of ${list.files.length}...`);
      const r = await fetch(list.files[i].url);
      if (!r.ok) throw new Error(String(r.status));
      entries.push({ name: names[i], data: new Uint8Array(await r.arrayBuffer()) });
    }
    const zip = makeZip(entries);
    const url = URL.createObjectURL(new Blob([zip.buffer as ArrayBuffer], { type: 'application/zip' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = list.zip;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    say(`Saved ${list.zip} (${list.files.length} files).`);
  } catch {
    say("The files couldn't be downloaded. Please try again.");
  } finally {
    btn.disabled = false;
  }
}

document.querySelectorAll<HTMLButtonElement>('button[data-files]').forEach((btn) => {
  btn.hidden = false;
  btn.addEventListener('click', () => void download(btn));
});
