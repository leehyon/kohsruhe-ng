import { readFileSync } from 'node:fs';
import { parseDocument } from 'yaml';

/** Read one content YAML file, pointing syntax errors at the file and position. */
export function readYaml(path: string, file: string): unknown {
  let source: string;
  try {
    source = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') throw new Error(`${file}: missing file`);
    throw error;
  }
  const doc = parseDocument(source);
  const issue = doc.errors[0] ?? doc.warnings[0];
  if (issue) {
    const position = issue.linePos?.[0];
    throw new Error(`${file}${position ? `:${position.line}:${position.col}` : ''}: ${issue.message}`);
  }
  return doc.toJS();
}
