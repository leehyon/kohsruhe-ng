import type MarkdownIt from 'markdown-it';

function isExternalHref(href: string) {
  if (!/^(?:https?:)?\/\//i.test(href)) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URL(href, window.location.href).origin !== window.location.origin;
  } catch {
    return true;
  }
}

/** Opens links that leave the site in a new tab without an opener or referrer. */
export function decorateExternalLinks(md: MarkdownIt, rel = 'noopener noreferrer') {
  md.core.ruler.after('linkify', 'external_links', (state) => {
    for (const token of state.tokens) {
      if (token.type !== 'inline' || !token.children) continue;
      for (const child of token.children) {
        if (child.type !== 'link_open') continue;
        const href = child.attrGet('href');
        if (!href || !isExternalHref(href)) continue;
        child.attrSet('target', '_blank');
        child.attrSet('rel', rel);
      }
    }
  });
}
