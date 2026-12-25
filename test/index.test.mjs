import test from 'node:test';
import assert from 'node:assert/strict';
import {
  conversationsToHtmlArchive,
  conversationToMarkdown,
  parseConversationsJson,
  sanitizeExportFilename,
} from '../src/index.mjs';

const SAMPLE = JSON.stringify([
  {
    uuid: 'claude-1',
    name: 'Zero-Upload Architecture',
    created_at: '2026-11-18T09:15:00.000Z',
    updated_at: '2026-11-18T09:22:00.000Z',
    chat_messages: [
      { sender: 'human', text: 'How do I parse exports locally?', created_at: '2026-11-18T09:15:00.000Z' },
      { sender: 'assistant', text: 'Walk the active mapping branch.', created_at: '2026-11-18T09:16:00.000Z' },
    ],
  },
  {
    id: 'cgpt-2',
    title: 'SQL Index: Checklist / Tuning',
    create_time: 1763200000,
    update_time: 1763200500,
    current_node: 'n2',
    mapping: {
      n1: {
        parent: null,
        message: { author: { role: 'user' }, create_time: 1763200000, content: { parts: ['Give 2 SQL tips.'] } },
      },
      n2: {
        parent: 'n1',
        message: {
          author: { role: 'assistant' },
          create_time: 1763200500,
          content: { parts: ['1. Equality before range.\n2. Run EXPLAIN ANALYZE.'] },
        },
      },
    },
  },
]);

test('parses both ChatGPT mapping trees and Claude chat_messages arrays', () => {
  const convs = parseConversationsJson(SAMPLE);
  assert.equal(convs.length, 2);
  assert.equal(convs[0].source, 'Claude');
  assert.equal(convs[1].source, 'ChatGPT');
  assert.equal(convs[1].messages.length, 2);
});

test('generates clean Markdown and escaped standalone HTML archives', () => {
  const convs = parseConversationsJson(SAMPLE);
  const md = conversationToMarkdown(convs[0]);
  assert.match(md, /^# Zero-Upload Architecture/);
  assert.match(md, /## User/);
  assert.match(md, /## Assistant/);

  const html = conversationsToHtmlArchive(convs);
  assert.match(html, /<!doctype html>/);
  assert.match(html, /AI Chat Archive \(2\)/);
  assert.equal(sanitizeExportFilename('SQL Index: Checklist / Tuning'), 'SQL-Index-Checklist-Tuning');
});
