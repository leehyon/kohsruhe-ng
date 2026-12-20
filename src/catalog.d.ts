declare module 'virtual:blog' {
  export const posts: (import('./post').Post & { load: () => Promise<{ default: string }> })[];
}
