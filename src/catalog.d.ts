declare module 'virtual:blog' {
  export const posts: (import('./post').Post & { load: () => Promise<{ default: import('./post').Story }> })[];
}

declare module 'virtual:blog-search' {
  const index: Record<string, string>;
  export default index;
}
