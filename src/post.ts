export const kinds = ['Weekly', 'Essays', 'Notes'] as const;

export interface Post {
  slug: string;
  title: string;
  date: string;
  kind: typeof kinds[number];
  tags: string[];
  excerpt: string;
}
