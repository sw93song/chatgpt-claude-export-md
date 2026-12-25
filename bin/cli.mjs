#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  conversationsToHtmlArchive,
  conversationToMarkdown,
  formatIsoDate,
  parseConversationsJson,
  sanitizeExportFilename,
} from '../src/index.mjs';

const args = process.argv.slice(2);

function getFlag(name) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
}

if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  console.log(`chatgpt-claude-export-md — Convert ChatGPT & Claude conversations.json to Markdown or HTML

Usage:
  node bin/cli.mjs <conversations.json> [--out ./export] [--format md|html] [--search "keyword"]

Examples:
  node bin/cli.mjs conversations.json --out ./obsidian-notes --format md
  node bin/cli.mjs conversations.json --search "PostgreSQL" --format html --out ./archive.html
`);
  process.exit(0);
}

const inputPath = args.find((a, i, arr) => {
  if (a.startsWith('-')) return false;
  if (i > 0 && ['--out', '--format', '--search'].includes(arr[i - 1])) return false;
  return true;
});

if (!inputPath) {
  console.error('Error: please specify a conversations.json file path.');
  process.exit(1);
}

const format = (getFlag('--format') || 'md').toLowerCase();
const search = (getFlag('--search') || '').trim().toLowerCase();
const out = getFlag('--out') || (format === 'html' ? 'ai-chats-archive.html' : './exported-md');

const raw = readFileSync(inputPath, 'utf8');
let convs = parseConversationsJson(raw);

if (search) {
  convs = convs.filter(
    (c) =>
      c.title.toLowerCase().includes(search) ||
      c.messages.some((m) => m.text.toLowerCase().includes(search))
  );
}

if (format === 'html') {
  const html = conversationsToHtmlArchive(convs);
  writeFileSync(out, html, 'utf8');
  console.log(`Exported ${convs.length} conversation(s) -> ${out}`);
} else {
  mkdirSync(out, { recursive: true });
  const usedNames = new Set();
  for (let i = 0; i < convs.length; i++) {
    const c = convs[i];
    const datePrefix = formatIsoDate(c.createdAt);
    const base = sanitizeExportFilename(c.title, `chat-${i + 1}`);
    let name = datePrefix ? `${datePrefix}-${base}` : base;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${datePrefix ? `${datePrefix}-${base}` : base}-${suffix++}`;
    }
    usedNames.add(name);
    writeFileSync(join(out, `${name}.md`), conversationToMarkdown(c), 'utf8');
  }
  console.log(`Exported ${convs.length} Markdown file(s) -> ${out}`);
}
