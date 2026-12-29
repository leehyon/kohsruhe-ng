import { REMARK42_HOST, REMARK42_SITE_ID, remarkThreadUrl, type RemarkTheme } from './remark42';
import { REMARK42_DARK_PROPERTIES, REMARK42_LIGHT_PROPERTIES } from './remark42-theme';

export interface Remark42Config {
  host: string;
  site_id: string;
  url?: string;
  node?: HTMLElement;
  components?: string[];
  theme?: RemarkTheme | 'auto';
  page_title?: string;
  max_shown_comments?: number;
  simple_view?: boolean;
  custom_properties?: Record<string, string>;
  custom_properties_dark?: Record<string, string>;
}

export interface Remark42Instance {
  destroy(): void;
  changeTheme(theme: RemarkTheme): void;
}

interface Remark42Global {
  createInstance(config: Remark42Config): Remark42Instance;
  changeTheme(theme: RemarkTheme): void;
  destroy(): void;
}

declare global {
  interface Window {
    remark_config?: Remark42Config;
    REMARK42?: Remark42Global;
  }
}

const SCRIPT_TIMEOUT = 12_000;
let loading: Promise<Remark42Global> | undefined;
let attempts = 0;

function ensureGlobalConfig() {
  window.remark_config = {
    ...window.remark_config,
    host: REMARK42_HOST,
    site_id: REMARK42_SITE_ID,
  };
}

function loadRemark42(): Promise<Remark42Global> {
  if (window.REMARK42) {
    ensureGlobalConfig();
    return Promise.resolve(window.REMARK42);
  }
  if (loading) return loading;
  ensureGlobalConfig();
  loading = new Promise<Remark42Global>((resolve, reject) => {
    const script = document.createElement('script');
    script.type = 'module';
    script.async = true;
    // A failed module script stays failed for its URL in the browser's module map, so a retry
    // asks under a new query; the instance ignores the query and serves the same file. The
    // cache-busting query also bypasses any CDN edge cache and hits the origin, which is an
    // acceptable cost for a rare retry.
    attempts += 1;
    script.src = `${REMARK42_HOST}/web/embed.mjs${attempts > 1 ? `?retry=${attempts}` : ''}`;

    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      script.removeEventListener('load', onReady);
      script.removeEventListener('error', onError);
      window.removeEventListener('REMARK42::ready', onReady);
    };
    const fail = (error: Error) => {
      cleanup();
      script.remove();
      loading = undefined;
      reject(error);
    };
    const onReady = () => {
      if (!window.REMARK42) return;
      cleanup();
      resolve(window.REMARK42);
    };
    const onError = () => fail(new Error('Unable to load Remark42 widget'));
    timer = window.setTimeout(() => fail(new Error('Remark42 widget timed out')), SCRIPT_TIMEOUT);

    script.addEventListener('load', onReady);
    script.addEventListener('error', onError);
    window.addEventListener('REMARK42::ready', onReady);
    document.head.append(script);
  });
  return loading;
}

export interface MountRemark42Options {
  node: HTMLElement;
  theme: RemarkTheme;
  pageTitle: string;
}

export async function mountRemark42({ node, theme, pageTitle }: MountRemark42Options) {
  const id = node.dataset.remarkId;
  if (!id) throw new Error('Remark42 mount node is missing data-remark-id');
  const remark42 = await loadRemark42();
  return remark42.createInstance({
    host: REMARK42_HOST,
    site_id: REMARK42_SITE_ID,
    url: remarkThreadUrl(id),
    node,
    components: ['embed'],
    theme,
    page_title: pageTitle,
    max_shown_comments: 20,
    simple_view: true,
    custom_properties: REMARK42_LIGHT_PROPERTIES,
    custom_properties_dark: REMARK42_DARK_PROPERTIES,
  });
}
