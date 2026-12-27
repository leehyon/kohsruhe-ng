import MarkdownIt from 'markdown-it';
import { decorateExternalLinks } from './markdown-links';

// Comments are rendered from Remark42's raw `orig` Markdown with raw HTML disabled, so comment
// text crosses the comments origin as data and never as HTML the site injects (DR-009).
const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
decorateExternalLinks(md);

export function renderCommentMarkdown(source: string) {
  return md.render(source);
}
