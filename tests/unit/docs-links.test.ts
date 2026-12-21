/** Every relative link in docs/ points at a file that exists (plan Task 18). */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../../docs');

function markdownFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? markdownFiles(p) : p.endsWith('.md') ? [p] : [];
  });
}

describe('docs links', () => {
  const files = markdownFiles(ROOT);
  it('finds the docs', () => expect(files.length).toBeGreaterThan(5));
  for (const file of files) {
    it(file.slice(ROOT.length + 1).replace(/\\/g, '/'), () => {
      const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
      const broken = [...text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)]
        .map((m) => m[1])
        .filter((u) => !/^(https?:|mailto:|#)/i.test(u))
        .filter((u) => !existsSync(resolve(dirname(file), decodeURIComponent(u.split('#')[0]))));
      expect(broken).toEqual([]);
    });
  }
});
