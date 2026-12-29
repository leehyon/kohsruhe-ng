import MarkdownIt from 'markdown-it';
import { decorateExternalLinks } from './markdown-links';

// Comments are rendered from Remark42's raw `orig` Markdown with raw HTML disabled, so comment
// text crosses the comments origin as data and never as HTML the site injects (DR-009).
const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
decorateExternalLinks(md, 'noopener noreferrer ugc nofollow');

// Markdown images would let any commenter load remote pixels that reveal reader IPs, so turn
// them into plain links instead. Runs before external-link decoration to tag them like other links.
md.core.ruler.before('external_links', 'comment_images', (state) => {
  for (const token of state.tokens) {
    if (token.type !== 'inline' || !token.children) continue;
    const children: typeof token.children = [];
    let linkDepth = 0;
    for (const child of token.children) {
      if (child.type === 'link_open') linkDepth += 1;
      if (child.type === 'link_close') linkDepth -= 1;
      if (child.type !== 'image') {
        children.push(child);
        continue;
      }
      const src = child.attrGet('src');
      const alt = md.renderer.renderInlineAsText(child.children ?? [], md.options, state.env) || src || '';
      if (!src || !state.md.validateLink(src) || linkDepth > 0) {
        const text = new state.Token('text', '', 0);
        text.content = alt || src || '';
        children.push(text);
        continue;
      }
      const open = new state.Token('link_open', 'a', 1);
      open.attrSet('href', src);
      const title = child.attrGet('title');
      if (title) open.attrSet('title', title);
      const label = new state.Token('text', '', 0);
      label.content = alt || src;
      const close = new state.Token('link_close', 'a', -1);
      children.push(open, label, close);
    }
    token.children = children;
  }
});

export function renderCommentMarkdown(source: string) {
  return md.render(source);
}
