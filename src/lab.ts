/** What the Lab page lists, group by group. Add projects here when they are ready; a link is optional. */
export interface LabEntry {
  name: string;
  /** what it is, in one line */
  desc: string;
  link?: string;
}

export const lab: Record<string, LabEntry[]> = {};

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
