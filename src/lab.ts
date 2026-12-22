/** What the Lab page lists, group by group. Entries live in content/lab/projects.yaml; a link is optional. */
export interface LabEntry {
  name: string;
  /** what it is, in one line */
  desc: string;
  link?: string;
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
