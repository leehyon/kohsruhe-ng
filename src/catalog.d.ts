declare module 'virtual:photos' {
  export const albums: import('./photos').Album[];
  export const tags: ReturnType<typeof import('./photos').photoTags>;
}

declare module 'virtual:blog' {
  export const posts: (import('./post').Post & { load: () => Promise<{ default: import('./post').Story }> })[];
}

declare module 'virtual:blog-search' {
  const index: Record<string, string>;
  export default index;
}
