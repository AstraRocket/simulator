// URLs a GitHub API answer names, checked before a sync script fetches them: the answer is data, not a host list.

const AVATAR_HOST = 'avatars.githubusercontent.com';
const RAW_HOST = 'raw.githubusercontent.com';
const LOGIN = /^[A-Za-z0-9-]+$/;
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

/** The contributor's profile link, or throws unless it is exactly `https://github.com/<login>`. */
export function contributorUrl(url, login) {
  const want = `https://github.com/${login}`;
  if (typeof login !== 'string' || !LOGIN.test(login) || url !== want)
    throw new Error(`Refusing contributor ${login}: profile URL is not ${want} (${url})`);
  return want;
}

/**
 * The download URL, or throws when it is not https on GitHub's raw host under `pathPrefix`: the host alone would
 * take another repository's files as the pinned ones.
 */
export function rawDownloadUrl(url, name, pathPrefix) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || parsed.hostname !== RAW_HOST)
    throw new Error(`Refusing ${name}: download URL is not on ${RAW_HOST} (${parsed.origin})`);
  if (!pathPrefix.startsWith('/') || !pathPrefix.endsWith('/') || !parsed.pathname.startsWith(pathPrefix))
    throw new Error(`Refusing ${name}: download URL is not under ${pathPrefix} (${parsed.pathname})`);
  return parsed;
}
