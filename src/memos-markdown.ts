import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import python from 'highlight.js/lib/languages/python';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';

// Loaded only when the Memos page has records to show (moments.ts imports this module dynamically),
// so the Markdown renderer and its languages never enter the initial bundle.
const languages = {
  bash, c, cpp, css, diff, go, java, javascript, json, markdown, python, rust, sql, typescript, xml, yaml,
};
for (const [name, language] of Object.entries(languages))
  hljs.registerLanguage(name, language);

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight(code, language) {
    if (language && hljs.getLanguage(language)) {
      try {
        return hljs.highlight(code, { language, ignoreIllegals: true }).value;
      } catch {
        return '';
      }
    }
    return '';
  },
}).use(footnote);

function addTaskLists() {
  md.core.ruler.after('inline', 'memo_task_lists', (state) => {
    const open: number[] = [];
    const seenItems = new Set<number>();
    for (let index = 0; index < state.tokens.length; index++) {
      const token = state.tokens[index];
      if (token.type === 'inline' && token.children && open.length >= 2) {
        const itemIndex = open[open.length - 2];
        const item = state.tokens[itemIndex];
        if (item.type === 'list_item_open' && !seenItems.has(itemIndex)) {
          seenItems.add(itemIndex);
          const first = token.children[0];
          const match = first?.type === 'text'
            ? /^\[([ xX])\](?:[ \t]+|$)/.exec(first.content)
            : null;
          if (match && first) {
            first.content = first.content.slice(match[0].length);
            if (!first.content) token.children.shift();
            const checkbox = new state.Token('task_checkbox', '', 0);
            checkbox.meta = { checked: match[1].toLowerCase() === 'x' };
            token.children.unshift(checkbox);
            item.attrJoin('class', 'task-list-item');
            for (let parent = open.length - 3; parent >= 0; parent--) {
              const ancestor = state.tokens[open[parent]];
              if (ancestor.type === 'bullet_list_open' || ancestor.type === 'ordered_list_open') {
                ancestor.attrJoin('class', 'contains-task-list');
                break;
              }
            }
          }
        }
      }
      if (token.nesting === 1) open.push(index);
      else if (token.nesting === -1) open.pop();
    }
  });
}

function clampHeadings() {
  md.core.ruler.after('memo_task_lists', 'memo_headings', (state) => {
    for (const token of state.tokens) {
      if (token.type !== 'heading_open' && token.type !== 'heading_close') continue;
      const match = /^h([1-6])$/.exec(token.tag);
      if (match) token.tag = `h${Math.min(6, Number(match[1]) + 2)}`;
    }
  });
}

function isExternalHref(href: string) {
  if (!/^(?:https?:)?\/\//i.test(href)) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URL(href, window.location.href).origin !== window.location.origin;
  } catch {
    return true;
  }
}

function decorateLinks() {
  md.core.ruler.after('linkify', 'memo_links', (state) => {
    for (const token of state.tokens) {
      if (token.type !== 'inline' || !token.children) continue;
      for (const child of token.children) {
        if (child.type !== 'link_open') continue;
        const href = child.attrGet('href');
        if (!href || !isExternalHref(href)) continue;
        child.attrSet('target', '_blank');
        child.attrSet('rel', 'noopener noreferrer');
      }
    }
  });
}

function renderCodeBlock(content: string, language: string) {
  const label = language || 'text';
  const escapedLabel = md.utils.escapeHtml(label);
  const languageClass = language
    ? ` class="language-${md.utils.escapeHtml(language)} hljs"`
    : ' class="hljs"';
  let highlighted = md.utils.escapeHtml(content);
  if (language && hljs.getLanguage(language)) {
    try {
      highlighted = hljs.highlight(content, { language, ignoreIllegals: true }).value;
    } catch {
      highlighted = md.utils.escapeHtml(content);
    }
  }
  return `<div class="memo-code"><div class="memo-code-head"><span class="memo-code-language">${escapedLabel}</span></div><pre tabindex="0"><code${languageClass}>${highlighted}</code></pre></div>\n`;
}

md.renderer.rules.fence = (tokens, index) => {
  const token = tokens[index];
  const info = token.info ? md.utils.unescapeAll(token.info).trim() : '';
  const language = info.split(/\s+/, 1)[0] ?? '';
  return renderCodeBlock(token.content, language);
};
md.renderer.rules.code_block = (tokens, index) =>
  renderCodeBlock(tokens[index].content, '');
md.renderer.rules.task_checkbox = (tokens, index) => {
  const checked = tokens[index].meta?.checked ? ' checked' : '';
  return `<input type="checkbox" class="task-checkbox" disabled${checked} aria-hidden="true">`;
};

addTaskLists();
clampHeadings();
decorateLinks();

export function renderMemoMarkdown(source: string, docId: string) {
  const safeDocId = docId.replace(/[^\w-]/g, '') || 'memo';
  return md.render(source, { docId: safeDocId });
}
