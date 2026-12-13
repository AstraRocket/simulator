import { describe, it, expect } from 'vitest';
// @ts-expect-error - a plain .mjs build script helper, no types
import { avatarFetchUrl, avatarType, contributorUrl, rawDownloadUrl } from '../../scripts/lib/githubUrls.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fetchUrl = avatarFetchUrl as (url: string) => URL | null;
const type = avatarType as (contentType: string | null) => string | null;
const raw = rawDownloadUrl as (url: string, name: string, pathPrefix: string) => URL;
const profile = contributorUrl as (url: unknown, login: unknown) => string;
const script = (name: string) => readFileSync(fileURLToPath(new URL(`../../scripts/${name}`, import.meta.url)), 'utf8');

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

describe('the profile URL from a contributors answer', () => {
  it('takes exactly the github.com page of the login', () => {
    expect(profile('https://github.com/octo-cat', 'octo-cat')).toBe('https://github.com/octo-cat');
  });

  it.each([
    ['https://github.com/someone-else', 'octo'],
    ['https://evil.example/octo', 'octo'],
    ['http://github.com/octo', 'octo'],
    ['https://github.com.evil.example/octo', 'octo'],
    ['https://github.com/octo/../evil', 'octo'],
    ['https://github.com/octo?x=1', 'octo'],
    ['https://github.com/../x', '../x'],
    ['javascript:alert(1)', 'octo'],
    [undefined, 'octo'],
  ])('throws for %s as %s', (url, login) => {
    expect(() => profile(url, login)).toThrow(/Refusing contributor/);
  });

  it('is what sync-contributors publishes', () => {
    expect(script('sync-contributors.mjs')).toContain('url: contributorUrl(c.html_url, c.login),');
  });
});

describe('the download URL from a contents listing', () => {
  const PREFIX = '/o/r/abc/core/examples/';

  it('takes GitHub raw files over https under the pinned repository, commit and folder', () => {
    expect(raw('https://raw.githubusercontent.com/o/r/abc/core/examples/x.ork', 'x.ork', PREFIX).hostname).toBe(
      'raw.githubusercontent.com',
    );
  });

  it.each([
    'http://raw.githubusercontent.com/o/r/abc/core/examples/x.ork',
    'https://evil.example/o/r/abc/core/examples/x.ork',
    'https://raw.githubusercontent.com.evil.example/o/r/abc/core/examples/x.ork',
    'https://raw.githubusercontent.com/evil/r/abc/core/examples/x.ork',
    'https://raw.githubusercontent.com/o/r/other/core/examples/x.ork',
    'https://raw.githubusercontent.com/o/r/abc/core/examples/../../../../evil/r/abc/x.ork',
    'https://raw.githubusercontent.com/o/r/abc/core/examples/%2e%2e/%2e%2e/%2e%2e/%2e%2e/evil/x.ork',
  ])('throws for %s', (url) => {
    expect(() => raw(url, 'x.ork', PREFIX)).toThrow(/Refusing x\.ork/);
  });

  it('is checked against the pinned slug, ref and examples path in sync-examples', () => {
    expect(script('sync-examples.mjs')).toContain(
      'rawDownloadUrl(e.download_url, e.name, `/${slug}/${ref}/${EXAMPLES_PATH}/`)',
    );
  });
});
