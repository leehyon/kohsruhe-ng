import { REMARK42_HOST, REMARK42_SITE_ID } from './remark42';

export interface Remark42User {
  id?: string;
  name: string;
  picture?: string;
  admin?: boolean;
}

export interface Remark42Comment {
  id: string;
  pid?: string;
  /** HTML rendered and sanitized by Remark42; the site does not inject it */
  text: string;
  /** Comment Markdown as submitted; the site renders this with raw HTML disabled */
  orig?: string;
  user: Remark42User;
  time: string;
  score?: number;
  vote?: number;
  pin?: boolean;
  delete?: boolean;
}

export interface Remark42Node {
  comment: Remark42Comment;
  replies?: Remark42Node[];
}

export interface Remark42Thread {
  comments: Remark42Node[];
  info: { count: number; read_only?: boolean };
}

export interface Remark42Row {
  id: string;
  depth: number;
  name: string;
  admin: boolean;
  time: string;
  markdown: string;
}

const MAX_DEPTH = 3;
const UNAVAILABLE_COMMENT = 'Comment content is unavailable.';

// Older imported comments may only have the HTML `text` field, not `orig`; keep their
// words readable without injecting the instance's HTML.
function htmlToPlainText(html: string) {
  const text = html
    .replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|blockquote|pre|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (entity, code: string) => {
      const value = code[0]?.toLowerCase() === 'x' ? Number.parseInt(code.slice(1), 16) : Number.parseInt(code, 10);
      try {
        return Number.isFinite(value) ? String.fromCodePoint(value) : entity;
      } catch {
        return entity;
      }
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
  return text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** The public thread for one article, read without credentials so any page can render it */
export async function fetchThread(url: string, signal?: AbortSignal): Promise<Remark42Thread> {
  const params = new URLSearchParams({ site: REMARK42_SITE_ID, format: 'tree', url });
  const response = await fetch(`${REMARK42_HOST}/api/v1/find?${params}`, { signal });
  if (!response.ok) throw new Error(`Remark42 responded with ${response.status}`);
  return await response.json() as Remark42Thread;
}

/** Deleted placeholders are kept only while a reply still hangs under them */
function prune(nodes: Remark42Node[]): Remark42Node[] {
  return nodes.flatMap((node) => {
    const replies = prune(node.replies ?? []);
    return node.comment.delete && !replies.length ? [] : [{ comment: node.comment, replies }];
  });
}

export function threadRows(thread: Remark42Thread): Remark42Row[] {
  const rows: Remark42Row[] = [];
  const walk = (nodes: Remark42Node[], depth: number) => {
    for (const { comment, replies = [] } of nodes) {
      if (comment.delete) {
        walk(replies, depth);
        continue;
      }
      rows.push({
        id: comment.id,
        depth: Math.min(depth, MAX_DEPTH),
        name: comment.user?.name?.trim() || 'Anonymous',
        admin: !!comment.user?.admin,
        time: comment.time,
        markdown: comment.orig?.trim()
          ? comment.orig
          : htmlToPlainText(comment.text ?? '') || UNAVAILABLE_COMMENT,
      });
      walk(replies, depth + 1);
    }
  };
  walk(prune(thread.comments ?? []), 0);
  return rows;
}
