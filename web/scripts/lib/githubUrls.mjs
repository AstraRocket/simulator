// URLs a GitHub API answer names, checked before a sync script fetches them: the answer is data, not a host list.

const AVATAR_HOST = 'avatars.githubusercontent.com';
const RAW_HOST = 'raw.githubusercontent.com';
const AVATAR_TYPE = /^image\/(png|jpeg|gif|webp)$/;

/** The avatar URL at 64 px, or null when it is not https on GitHub's avatar host. */
export function avatarFetchUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== AVATAR_HOST) return null;
  parsed.searchParams.set('s', '64');
  return parsed;
}

/** The content type to inline as a `data:` URI, or null when it is not a plain image type. */
export function avatarType(contentType) {
  const type = (contentType || 'image/png').split(';')[0].trim().toLowerCase();
  return AVATAR_TYPE.test(type) ? type : null;
}

/** The download URL, or throws when it is not https on GitHub's raw host. */
export function rawDownloadUrl(url, name) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== RAW_HOST)
    throw new Error(`Refusing ${name}: download URL is not on ${RAW_HOST} (${parsed.origin})`);
  return parsed;
}
