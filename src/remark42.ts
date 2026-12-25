export const REMARK42_HOST = 'https://comments.kohsruhe.com';
export const REMARK42_SITE_ID = 'kohsruhe';
export const REMARK42_PERMALINK_ORIGIN = 'https://kohsruhe.com';

export type RemarkTheme = 'light' | 'dark';

export function remarkId(slug: string) {
  return `blog/${slug}`;
}

export function remarkThreadUrl(id: string) {
  return `${REMARK42_PERMALINK_ORIGIN}/${id}`;
}
