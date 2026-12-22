import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { LabEntry } from '../src/lab';
import { readYaml } from './yaml';

const file = 'lab/projects.yaml';

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && value === value.trim();
}

function link(value: unknown): value is string {
  if (!text(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Read Lab projects in group order, then entry order. */
export function readLab(root: string): Record<string, LabEntry[]> {
  const data = readYaml(join(root, 'lab', 'projects.yaml'), file);
  if (data === null || typeof data !== 'object' || Array.isArray(data))
    throw new Error(`${file}: expected a mapping of groups to project lists`);
  const groups: Record<string, LabEntry[]> = Object.create(null);
  for (const [group, entries] of Object.entries(data)) {
    if (!text(group)) throw new Error(`${file}: group names must be nonempty text`);
    if (!Array.isArray(entries))
      throw new Error(`${file}: group ${group}: expected a list of projects`);
    groups[group] = entries.map((value, index) => {
      const label = `${file}: group ${group} entry ${index + 1}`;
      if (value === null || typeof value !== 'object' || Array.isArray(value))
        throw new Error(`${label}: expected a mapping`);
      const entry = value as Record<string, unknown>;
      const unknown = Object.keys(entry).find(key => !['name', 'desc', 'link'].includes(key));
      if (unknown) throw new Error(`${label}: unknown field ${unknown}`);
      const { name, desc, link: url } = entry;
      if (!text(name)) throw new Error(`${label}: name must be nonempty text`);
      if (!text(desc)) throw new Error(`${label}: desc must be nonempty text`);
      if (url !== undefined && !link(url))
        throw new Error(`${label}: link must be an http(s) URL`);
      return url === undefined ? { name, desc } : { name, desc, link: url };
    });
  }
  return groups;
}

export function lab(root: string): Plugin {
  const groups = readLab(root);
  return {
    name: 'public-lab',
    resolveId(id) {
      if (id === 'virtual:lab') return `\0${id}`;
    },
    load(id) {
      if (id === '\0virtual:lab') return `export const lab = JSON.parse(${JSON.stringify(JSON.stringify(groups))});`;
    },
  };
}
