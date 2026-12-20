export const profile = 'https://ohai.social/@leehyon';
const endpoint = 'https://ohai.social/api/v1/accounts/113175461650196839/statuses';
const cacheKey = 'live:ohai.social:leehyon:v1';
const lifetime = 6 * 60 * 60 * 1000;

interface Status {
  id: string;
  created_at: string;
  content: string;
  spoiler_text: string;
  sensitive: boolean;
  media_attachments: { type: string; url: string; preview_url: string | null; description: string | null }[];
}

interface Snapshot {
  saved: number;
  statuses: Status[];
  next?: string;
}

function publicStatuses(data: unknown): Status[] {
  if (!Array.isArray(data)) throw new Error('Invalid LIVE response');
  return data.filter(s => s.visibility === 'public' && s.reblog === null && s.in_reply_to_id === null)
    .map(s => {
      if (typeof s.id !== 'string' || !/^\d+$/.test(s.id)
        || typeof s.created_at !== 'string' || !Number.isFinite(Date.parse(s.created_at))
        || typeof s.content !== 'string' || typeof s.spoiler_text !== 'string'
        || typeof s.sensitive !== 'boolean' || !Array.isArray(s.media_attachments)
        || s.media_attachments.some((m: Status['media_attachments'][number]) =>
          !m || typeof m.type !== 'string' || typeof m.url !== 'string'
          || (m.preview_url != null && typeof m.preview_url !== 'string'))) {
        throw new Error('Invalid LIVE status');
      }
      return s;
    });
}

function parts(html: string) {
  // Parse in an inert template; only text and web links reach the screen.
  const template = document.createElement('template');
  template.innerHTML = html;
  const result: { text: string; href?: string }[] = [];
  function visit(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) result.push({ text: node.textContent ?? '' });
    if (!(node instanceof Element) || node.matches('script, style')) return;
    if (node.matches('a')) {
      const href = node.getAttribute('href') ?? '';
      result.push({ text: node.textContent || href, href: /^https?:\/\//i.test(href) ? href : undefined });
      return;
    }
    node.childNodes.forEach(visit);
    if (node.matches('br,p')) result.push({ text: '\n' });
  }
  template.content.childNodes.forEach(visit);
  if (result.at(-1)?.text === '\n') result.pop();
  return result;
}

export function entries(snapshot: Snapshot) {
  return snapshot.statuses.map(s => ({
    id: s.id,
    date: s.created_at,
    time: new Date(s.created_at).toISOString().slice(0, 16).replace('T', ' ').replaceAll('-', '.'),
    warning: s.spoiler_text || (s.sensitive ? 'Sensitive content' : ''),
    body: parts(s.content),
    images: s.media_attachments.filter(m => m.type === 'image' && /^https:\/\//i.test(m.url))
      .map(m => ({
        url: m.url,
        preview: m.preview_url && /^https:\/\//i.test(m.preview_url) ? m.preview_url : m.url,
        alt: m.description || 'Mastodon photo',
      })),
    otherMedia: s.media_attachments.some(m => m.type !== 'image'),
  }));
}

let memory: Snapshot | undefined;
let pending: Promise<Snapshot> | undefined;

export function cachedFeed() {
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const data = JSON.parse(raw);
      if (!Number.isFinite(data.saved)) throw new Error('Invalid LIVE cache date');
      if (!memory || data.saved > memory.saved) {
        memory = { saved: data.saved, statuses: publicStatuses(data.statuses), next: data.next };
      }
    }
  } catch (error) {
    console.warn('Cannot read LIVE cache', error);
  }
  return memory;
}

export function fresh(snapshot: Snapshot) {
  const age = Date.now() - snapshot.saved;
  return age >= 0 && age < lifetime;
}

async function request(cursor?: string): Promise<Snapshot> {
  const url = new URL(endpoint);
  url.search = 'limit=20&exclude_replies=true&exclude_reblogs=true';
  if (cursor) url.searchParams.set('max_id', cursor);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), credentials: 'omit' });
  if (!response.ok) throw new Error(`LIVE: HTTP ${response.status}`);
  const statuses = publicStatuses(await response.json());
  const next = response.headers.get('Link')?.match(/<[^>]*[?&]max_id=(\d+)[^>]*>;\s*rel="next"/)?.[1];
  return { saved: Date.now(), statuses, next };
}

export function loadFeed(cursor?: string) {
  if (cursor) return request(cursor);
  pending ??= request().then(snapshot => {
    memory = snapshot;
    try {
      localStorage.setItem(cacheKey, JSON.stringify(snapshot));
    } catch (error) {
      console.warn('Using in-memory LIVE cache', error);
    }
    return snapshot;
  }).finally(() => { pending = undefined; });
  return pending;
}
