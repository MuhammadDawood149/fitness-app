// The privacy policy and the terms, from docs/legal.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import { linkTo } from './texts.ts';
import type { Language } from './texts.ts';

export function legalHtml(name: 'privacy' | 'terms', language: Language): string {
  const file = path.join(
    process.cwd(),
    '..',
    '..',
    'docs',
    'legal',
    `${name}${language === 'ur' ? '-ur' : ''}.md`,
  );
  const text = readFileSync(file, 'utf8').replace(/^---[\s\S]*?---\s*/, '');
  // The pages link to each other by the names they have in docs/legal.
  return marked
    .parse(text, { async: false })
    .replace(
      /href="(privacy|terms)(-ur)?"/g,
      (_, page: string, urdu?: string) => `href="${linkTo(urdu ? 'ur' : 'en', `${page}/`)}"`,
    );
}
