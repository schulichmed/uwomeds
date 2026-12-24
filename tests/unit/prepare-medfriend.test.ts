import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prepareMedfriend, rewriteHtml, SITE_BAR } from '../../scripts/prepare-medfriend.mjs';
import { SITE_MENU } from '../../src/data/site-menu.mjs';

const FIXTURE = 'tests/fixtures/medfriend-fake';
const temps: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'mf-'));
  temps.push(d);
  return d;
};
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('prepareMedfriend', () => {
  it('copies the site but not decks, tools, .github or dotfiles', () => {
    const dest = tmp();
    const { copied, decks } = prepareMedfriend(FIXTURE, dest);
    expect(existsSync(join(dest, 'index.html'))).toBe(true);
    expect(existsSync(join(dest, 'fom/questions.json'))).toBe(true);
    expect(existsSync(join(dest, 'fom/anki/b1.apkg'))).toBe(false);
    expect(existsSync(join(dest, 'tools'))).toBe(false);
    expect(existsSync(join(dest, '.github'))).toBe(false);
    expect(existsSync(join(dest, '.env'))).toBe(false);
    expect(copied).toBe(8);
    expect(decks).toEqual([{ path: 'fom/anki/b1.apkg', sha256: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
  });

  it('fails on a file over 25 MiB', () => {
    const src = tmp();
    cpSync(FIXTURE, src, { recursive: true });
    mkdirSync(join(src, 'big'), { recursive: true });
    writeFileSync(join(src, 'big/huge.pdf'), Buffer.alloc(26 * 1024 * 1024));
    expect(() => prepareMedfriend(src, tmp())).toThrow('file over 25 MiB: big/huge.pdf');
  });

  it('swaps Firebase for the uwomeds.com account on pages that sync', () => {
    const dest = tmp();
    prepareMedfriend(FIXTURE, dest);
    const quiz = readFileSync(join(dest, 'fom/quiz.html'), 'utf8');
    expect(quiz).not.toMatch(/firebase|fake-key/i);
    expect(quiz).toContain('window.PORTAL_SYNC_CFG = {"stores": ["nsq.fake.v1."]}');
    // The account storage loads before sync.js reads it.
    expect(quiz).toMatch(/<script src="\/medfriend-account\.js\?v=[0-9a-f]{8}"><\/script>/);
    expect(quiz.indexOf('/medfriend-account.js')).toBeGreaterThan(-1);
    expect(quiz.indexOf('/medfriend-account.js')).toBeLessThan(quiz.indexOf('sync.js?v=1'));
    // Pages without sync are left alone.
    expect(readFileSync(join(dest, 'fom/b1.html'), 'utf8')).not.toContain('/medfriend-account.js');
  });

  it('rewrites pages: site bar, links, decks, no analytics', () => {
    const dest = tmp();
    prepareMedfriend(FIXTURE, dest);
    const hub = readFileSync(join(dest, 'index.html'), 'utf8');
    expect(hub).toContain('<header class="uwomeds-bar"');
    expect(hub).toMatch(/href="\/medfriend-bar\.css\?v=[0-9a-f]{8}"/);
    expect(hub).toMatch(/<script src="\/medfriend-bar\.js\?v=[0-9a-f]{8}" defer><\/script>/);
    expect(hub).toContain('<link rel="stylesheet" href="/medfriend/base.css">');
    expect(hub).toContain('<meta property="og:url" content="https://uwomeds.com/medfriend/">');
    expect(hub).toContain('<link rel="canonical" href="https://uwomeds.com/medfriend/">');
    expect(hub).not.toContain('cloudflareinsights');
    expect(hub).not.toContain('schulichmed.github.io');
    const b1 = readFileSync(join(dest, 'fom/b1.html'), 'utf8');
    expect(b1).toContain('href="/medfriend/"');
    expect(b1).toContain('href="/medfriend/fom/anki/b1.apkg"');
    expect(b1).not.toContain('schulichmed.github.io');
    const landing = readFileSync(join(dest, 'clinical-skills/landing.html'), 'utf8');
    expect(landing).toContain('url=/medfriend/clinical-skills/exam.html');
  });

  it('the bar carries the site header\'s menu, MedFriend current', () => {
    for (const group of SITE_MENU) {
      expect(SITE_BAR).toContain(`${group.label.replace(/&/g, '&amp;')}</${group.items ? 'summary' : 'a'}>`);
      for (const item of group.items ?? []) {
        // every entry has its icon, between the link and its label
        expect(item.icon).toBeTruthy();
        expect(SITE_BAR).toContain(`<a href="${item.url}"><span class="uwomeds-bar-icon"><svg`);
        expect(SITE_BAR).toContain(`</svg></span>${item.label.replace(/&/g, '&amp;')}</a>`);
      }
    }
    expect(SITE_BAR).toContain('<li data-section="medfriend" data-current><a class="uwomeds-bar-top" href="/medfriend/" aria-current="page">');
    expect(SITE_BAR).toContain('href="/search/"');
  });

  it('adds no bar to the animations framed inside lecture notes', () => {
    const page = '<html><head><title>x</title></head><body data-embed="neuro"><p>a</p></body></html>';
    const out = rewriteHtml(page, 'pom2/guides/s/neuro-c-horner.html');
    expect(out).not.toContain('uwomeds-bar');
    expect(out).not.toContain('medfriend-bar.css');
    expect(rewriteHtml(page.replace(' data-embed="neuro"', ''), 'pom2/guides/Neuro.html')).toContain('uwomeds-bar');
  });

  it('adds no bar to the animations framed on the Imaging page', () => {
    const plain = '<html><head><title>x</title></head><body class="xfrag"><p>a</p></body></html>';
    expect(rewriteHtml(plain, 'pom2/xray/anim/reading-a-plain-film.html')).not.toContain('uwomeds-bar');
    expect(rewriteHtml(plain, 'pom2/xray/index.html')).toContain('uwomeds-bar');
  });

  it('adds no bar to an animation in any other folder, by its data-embed mark', () => {
    const marked = '<html><head><title>x</title></head><body class="xfrag" data-embed="msk"><p>a</p></body></html>';
    expect(rewriteHtml(marked, 'pom3/new/clip.html')).not.toContain('uwomeds-bar');
  });

  it('leaves pages without a body or head intact', () => {
    expect(rewriteHtml('<p>fragment</p>', 'x.html')).toBe('<p>fragment</p>');
  });
});

describe('reports and presence (plan Task 28)', () => {
  const page = `<html><head>
<script>
(function(){
  var URL_="https://preclerkship-presence.schulichmed.workers.dev/",MINUTE=60000;
})();
</script>
<script>window.QUIZ_BLOCK = {"slug": "b1", "report": "https://preclerkship-report.schulichmed.workers.dev/", "dir": "fom"};</script>
</head><body></body></html>`;

  it('points the Report button at the site', () => {
    const out = rewriteHtml(page, 'fom/b1.html');
    expect(out).toContain('"report": "/api/medfriend/report/"');
    expect(out).not.toContain('preclerkship-report.');
  });

  it('adds the source download to the hub only', () => {
    const hub = '<html><head></head><body><footer><p>x</p></footer></body></html>';
    expect(rewriteHtml(hub, 'index.html')).toContain('href="/medfriend/source.zip"');
    expect(rewriteHtml(hub, 'fom/index.html')).not.toContain('source.zip');
  });

  it('counts visits through the site, not the old Worker', () => {
    const out = rewriteHtml(page, 'fom/b1.html');
    expect(out).not.toContain('preclerkship-presence');
    expect(out).toMatch(/<script src="\/medfriend-presence\.js\?v=[0-9a-f]{8}" defer><\/script>/);
    expect(out.match(/medfriend-presence\.js/g)).toHaveLength(1);
    expect(out).toContain('window.QUIZ_BLOCK');
  });
});
