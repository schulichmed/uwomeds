import { describe, expect, it } from 'vitest';
import { EXPORT_ROLES, EXPORT_SETS, recentYears, rowsToCsv, setsFor, yearSpan } from '../../src/lib/export';
import { crc32, makeZip, safeZipNames } from '../../src/lib/zip';

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686);
  });

  it('writes a readable stored zip', () => {
    const data = new TextEncoder().encode('fake transition document');
    const zip = makeZip([{ name: 'Fake Club/doc.pdf', data }, { name: 'é.txt', data: new Uint8Array() }], new Date(2026, 11, 22, 10, 30));
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const end = zip.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const centralAt = view.getUint32(end + 16, true);
    expect(view.getUint32(centralAt, true)).toBe(0x02014b50);
    expect(view.getUint32(centralAt + 16, true)).toBe(crc32(data));
    expect(new TextDecoder().decode(zip.slice(30, 30 + 'Fake Club/doc.pdf'.length))).toBe('Fake Club/doc.pdf');
    expect(new TextDecoder().decode(zip.slice(30 + 17, 30 + 17 + data.length))).toBe('fake transition document');
  });

  it('keeps names safe and unique', () => {
    expect(safeZipNames(['A/x.pdf', 'A/x.pdf', '../b:c.mp3', 'A/x'])).toEqual(['A/x.pdf', 'A/x (2).pdf', '_/b_c.mp3', 'A/x']);
  });
});

describe('export sets', () => {
  it('each role sees only its own areas', () => {
    expect(setsFor(['finance_admin']).map((s) => s.id)).toEqual(['budgets']);
    expect(setsFor(['community_admin']).map((s) => s.id)).toEqual(['transition', 'transition-docs', 'proposals', 'tasks']);
    expect(setsFor(['elections_manager']).map((s) => s.id)).toEqual(['nominations', 'speeches']);
    expect(setsFor(['site_admin']).map((s) => s.id)).not.toContain('speeches');
    expect(setsFor(['student'])).toEqual([]);
    expect(setsFor(['student', 'page_editor', 'elections_manager']).map((s) => s.id)).toEqual(['nominations', 'speeches']);
    expect(setsFor(null)).toEqual([]);
    expect(EXPORT_ROLES).not.toContain('student');
    expect(EXPORT_ROLES).not.toContain('page_editor');
  });

  it('every file set names its files', () => {
    for (const s of EXPORT_SETS.filter((x) => x.files)) {
      const row = { document_path: 'transition/2026-27/x/1.pdf', speech_path: 'e/n/speech-1.mp3', submitted_at: '2027-05-01T12:00:00Z',
        candidate_name: 'Sample Candidate', clubs: { name: 'Fake Club' }, elections: { title: 'Fake Election' }, election_positions: { title: 'VP Fake' } };
      expect(s.files!.path(row)).toBeTruthy();
      expect(s.files!.name(row)).toMatch(/^(Fake Club\/2027-05-01 transition document\.pdf|Fake Election\/VP Fake - Sample Candidate\.mp3)$/);
    }
  });

  it('academic years run September to September', () => {
    expect(yearSpan('2026-27')).toEqual({ from: '2026-09-01T00:00:00-04:00', to: '2027-09-01T00:00:00-04:00' });
    expect(recentYears('2026-27')).toEqual(['2026-27', '2025-26', '2024-25', '2023-24']);
  });

  it('flattens rows into a spreadsheet', () => {
    const csv = rowsToCsv([
      { id: '1', status: 'allocated', total: 12.5, events: [{ name: 'Night' }], clubs: { name: 'Fake Club' }, late: false },
      { id: '2', status: 'draft', total: null, events: [], clubs: { name: '=Fake' }, late: true },
    ]);
    expect(csv.split('\r\n')[0]).toBe('id,status,total,events,clubs.name,late');
    expect(csv.split('\r\n')[1]).toBe('1,allocated,12.5,"[{""name"":""Night""}]",Fake Club,no');
    expect(csv.split('\r\n')[2]).toBe("2,draft,,[],'=Fake,yes");
    expect(rowsToCsv([])).toContain('No records');
  });
});
