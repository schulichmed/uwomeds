import { describe, expect, it } from 'vitest';
import { OLD_ADDRESSES, oldClubSlug, oldFileAddress } from '../../src/lib/old-addresses';

describe('old WordPress addresses', () => {
  it('every one-segment address goes to a site path', () => {
    for (const to of Object.values(OLD_ADDRESSES)) expect(to).toMatch(/^\/([a-z-]+\/)?$/);
    expect(OLD_ADDRESSES['council-2']).toBe('/documents/');
  });

  it('file-like old addresses are redirected by the worker', () => {
    expect(oldFileAddress('/wp-login.php')).toBe('/login/');
    expect(oldFileAddress('/wp-login.php/')).toBeNull();
    expect(oldFileAddress('/login/')).toBeNull();
  });

  it('reads the club slug from an old club address', () => {
    expect(oldClubSlug('chess-club')).toBe('chess-club');
    expect(oldClubSlug('Chess-Club/')).toBe('chess-club');
    expect(oldClubSlug('')).toBeNull();
    expect(oldClubSlug(undefined)).toBeNull();
    expect(oldClubSlug('a/b')).toBeNull();
    expect(oldClubSlug('../admin')).toBeNull();
  });
});
