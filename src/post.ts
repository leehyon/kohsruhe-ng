export interface Story {
  html: string;
  headings: { id: string; title: string; level: number }[];
}

export function tagPath(tag: string, base = '/blog') {
  const key = tag.replace(/[^a-z0-9_-]/gu, char => `~${char.codePointAt(0)!.toString(16)}~`);
  return `${base}/tag/${key}`;
}

export interface Post {
  slug: string;
  title: string;
  date: string;
  updated?: string;
  tags: string[];
  excerpt: string;
}
