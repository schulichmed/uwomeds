import { describe, expect, it } from 'vitest';
import { COLLECTIONS, formToData, isEditable, slugify, uploadPath } from '../../src/lib/content-edit';

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe('formToData', () => {
  it('builds a page', () => {
    expect(formToData(COLLECTIONS.page, form({ title: ' Hub ', body_md: 'Text' }))).toEqual({ data: { title: 'Hub', body_md: 'Text' } });
  });
  it('needs the required fields', () => {
    expect(formToData(COLLECTIONS.council, form({ name: 'A' }))).toEqual({ error: 'Position is required.' });
  });
  it('needs a document link or file, and a safe link', () => {
    expect('error' in formToData(COLLECTIONS.document, form({ title: 'Doc' }))).toBe(true);
    expect('error' in formToData(COLLECTIONS.document, form({ title: 'Doc', url: 'javascript:alert(1)' }))).toBe(true);
    expect(formToData(COLLECTIONS.document, form({ title: 'Doc' }), { file_path: 'documents/a.pdf', url: '' }))
      .toEqual({ data: { title: 'Doc', file_path: 'documents/a.pdf' } });
  });
});

describe('uploads', () => {
  it('accepts office files and PDFs under 20 MB', () => {
    expect(uploadPath('Minutes Jan.PDF', 1000, 0)).toEqual({ path: 'documents/minutes-jan-0.pdf', type: 'application/pdf' });
    expect(uploadPath('x.exe', 10)).toHaveProperty('error');
    expect(uploadPath('x.pdf', 21 * 1024 * 1024)).toHaveProperty('error');
    expect(uploadPath('x.pdf', 0)).toHaveProperty('error');
  });
});

describe('helpers', () => {
  it('slugify and isEditable', () => {
    expect(slugify('Café & Council!')).toBe('cafe-council');
    expect(isEditable('page')).toBe(true);
    expect(isEditable('sponsor')).toBe(false);
    expect(isEditable('__proto__')).toBe(false);
  });
});
