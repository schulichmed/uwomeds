import { describe, expect, it } from 'vitest';
import { sitemapPaths, sitemapXml, staticPaths } from '../../src/lib/sitemap';

describe('sitemap', () => {
  it('lists the menu pages and the extras, never private ones', () => {
    const paths = staticPaths();
    for (const p of ['/', '/council/', '/clubs/', '/calendar/', '/contact/', '/help/', '/report-a-problem/']) expect(paths).toContain(p);
    for (const p of paths) expect(p).not.toMatch(/^\/(admin|api|login|medfriend|guide)/);
    expect(paths.every((p) => p.startsWith('/'))).toBe(true);
  });

  it('adds council positions and clubs, each once', () => {
    const paths = sitemapPaths(['osm', 'osm', 'anesthesiology-interest-group']);
    expect(paths).toContain('/council/president/');
    expect(paths).toContain('/clubs/osm/');
    expect(paths.filter((p) => p === '/clubs/osm/')).toHaveLength(1);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('writes absolute, escaped URLs', () => {
    const xml = sitemapXml('https://uwomeds.com/', ['/', '/clubs/a&b/']);
    expect(xml).toContain('<loc>https://uwomeds.com/</loc>');
    expect(xml).toContain('<loc>https://uwomeds.com/clubs/a&amp;b/</loc>');
    expect(xml.startsWith('<?xml')).toBe(true);
  });
});
