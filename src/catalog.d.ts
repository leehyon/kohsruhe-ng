declare module 'virtual:footprints' {
  export const places: import('./footprints').FootprintPlace[];
}

declare module 'virtual:lab' {
  export const lab: Record<string, import('./lab').LabEntry[]>;
}

declare module 'virtual:media' {
  export const media: import('./media').MediaLists;
}

declare module 'virtual:photos' {
  export const albums: import('./photos').Album[];
  export const tags: ReturnType<typeof import('./photos').photoTags>;
}

declare module 'virtual:blog' {
  export const posts: (import('./post').Post & { load: () => Promise<{ default: import('./post').Story }> })[];
}

declare module 'virtual:blog-search' {
  export function loadBlogSearch(): Promise<Record<string, string>>;
}
