import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { avatarFetchUrl, avatarType, rawDownloadUrl } from '../../scripts/lib/githubUrls.mjs';

const fetchUrl = avatarFetchUrl as (url: string) => URL | null;
const type = avatarType as (contentType: string | null) => string | null;
const raw = rawDownloadUrl as (url: string, name: string) => URL;

describe('the avatar URL from a contributors answer', () => {
  it('takes GitHub avatars over https, at 64 px', () => {
    expect(fetchUrl('https://avatars.githubusercontent.com/u/1?v=4')?.href).toBe(
      'https://avatars.githubusercontent.com/u/1?v=4&s=64',
    );
  });

  it.each([
    'http://avatars.githubusercontent.com/u/1',
    'https://evil.example/u/1',
    'https://avatars.githubusercontent.com.evil.example/u/1',
    'https://user@evil.example/avatars.githubusercontent.com',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'not a url',
  ])('refuses %s', (url) => {
    expect(fetchUrl(url)).toBeNull();
  });
});

describe('the avatar content type inlined as a data URI', () => {
  it('takes plain image types, without parameters, lowercased', () => {
    expect(type('image/png')).toBe('image/png');
    expect(type('IMAGE/JPEG; charset=binary')).toBe('image/jpeg');
    expect(type(null)).toBe('image/png');
  });

  it.each(['text/html', 'image/svg+xml', 'application/javascript', 'image/png,text/html'])('refuses %s', (t) => {
    expect(type(t)).toBeNull();
  });
});

describe('the download URL from a contents listing', () => {
  it('takes GitHub raw files over https', () => {
    expect(raw('https://raw.githubusercontent.com/o/r/abc/x.ork', 'x.ork').hostname).toBe('raw.githubusercontent.com');
  });

  it.each([
    'http://raw.githubusercontent.com/o/r/abc/x.ork',
    'https://evil.example/x.ork',
    'https://raw.githubusercontent.com.evil.example/x.ork',
  ])('throws for %s', (url) => {
    expect(() => raw(url, 'x.ork')).toThrow(/Refusing x\.ork/);
  });
});
