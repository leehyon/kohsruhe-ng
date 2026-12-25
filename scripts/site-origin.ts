export const DEFAULT_SITE_ORIGIN = 'http://127.0.0.1:4173';
const SITE_URL_ERROR = 'SITE_URL must be an HTTP(S) origin without credentials, path, query or hash';

export function resolveSiteOrigin(value: string | undefined = process.env.SITE_URL): string {
  const source = value ?? DEFAULT_SITE_ORIGIN;
  // Check the raw authority before URL normalizes dot segments and backslashes.
  if (!/^https?:\/\/[^/\\@?#\s]+\/?$/i.test(source))
    throw new Error(SITE_URL_ERROR);
  try {
    return new URL(source).origin;
  } catch (error) {
    throw new Error(SITE_URL_ERROR, { cause: error });
  }
}

export function requireSiteOrigin(value: string | undefined = process.env.SITE_URL): string {
  if (value === undefined)
    throw new Error('SITE_URL is required for npm run build:release; set it to the public HTTP(S) origin');
  return resolveSiteOrigin(value);
}
