// The privacy policy and the terms, from docs/legal.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';

export function legalHtml(name: 'privacy' | 'terms'): string {
  const file = path.join(process.cwd(), '..', '..', 'docs', 'legal', `${name}.md`);
  const text = readFileSync(file, 'utf8').replace(/^---[\s\S]*?---\s*/, '');
  return marked.parse(text, { async: false });
}
