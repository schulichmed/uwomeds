import { describe, expect, it } from 'vitest';
import { builtIn, checkData, mediaUrl } from '../../src/lib/content';
import { renderMarkdown } from '../../src/lib/markdown';

describe('checkData', () => {
  it('keeps a valid page and trims it', () => {
    expect(checkData('page', { title: '  Hub ', body_md: 'Text' })).toEqual({ title: 'Hub', body_md: 'Text' });
  });
  it('drops rows missing what they need', () => {
    expect(checkData('page', { body_md: 'x' })).toBeNull();
    expect(checkData('council', { name: 'A' })).toBeNull();
    expect(checkData('document', { title: 'No link' })).toBeNull();
    expect(checkData('update', { title: 'x', date: 'soon' })).toBeNull();
    expect(checkData('page', null)).toBeNull();
  });
  it('refuses unsafe document links', () => {
    expect(checkData('document', { title: 'x', url: 'javascript:alert(1)' })).toBeNull();
    expect(checkData('document', { title: 'x', url: '//evil.example/a' })).toBeNull();
    expect(checkData('document', { title: 'x', url: '/documents/a.docx' })?.url).toBe('/documents/a.docx');
  });
});

describe('builtIn', () => {
  it('has the council pages, members and documents', () => {
    expect(builtIn('page').length).toBeGreaterThan(0);
    expect(builtIn('council').map((m) => m.position)).toEqual(builtIn('council').map((_, i) => i));
    expect(builtIn('document').every((d) => d.data.url?.startsWith('/documents/'))).toBe(true);
    expect(builtIn('sponsor')).toEqual([]);
  });
});

describe('mediaUrl', () => {
  it('builds a public storage address', () => {
    expect(mediaUrl('https://x.supabase.co/', 'docs/a b.pdf')).toBe('https://x.supabase.co/storage/v1/object/public/site-media/docs/a%20b.pdf');
    expect(mediaUrl(undefined, 'a.pdf')).toBeUndefined();
    expect(mediaUrl('https://x', '/documents/a.docx')).toBe('/documents/a.docx');
  });
});

describe('page markdown', () => {
  it('escapes raw HTML in saved text', () => {
    expect(renderMarkdown('<script>alert(1)</script>')).not.toContain('<script>');
  });
});
