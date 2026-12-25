function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseSafeTimestamp(val, isSeconds = false) {
  if (typeof val === 'number') {
    const ms = isSeconds ? val * 1000 : val;
    if (!Number.isFinite(ms)) return undefined;
    const t = new Date(ms).getTime();
    return Number.isFinite(t) ? t : undefined;
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (!Number.isFinite(parsed)) return undefined;
    const t = new Date(parsed).getTime();
    return Number.isFinite(t) ? t : undefined;
  }
  return undefined;
}

export function formatIsoDate(ts) {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return '';
  const d = new Date(ts);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function sanitizeExportFilename(title, fallback = 'conversation') {
  const cleaned = String(title || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60)
    .replace(/[.-\s]+$/g, '')
    .replace(/^[.-\s]+/g, '');
  return cleaned || fallback;
}

function extractChatGptText(msg) {
  const content = msg?.content;
  if (!content) return '';
  if (typeof content === 'string') return content;
  if (Array.isArray(content.parts)) {
    return content.parts
      .map((p) => {
        if (typeof p === 'string') return p;
        if (p && typeof p === 'object' && typeof p.text === 'string') return p.text;
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  if (typeof content.text === 'string') return content.text;
  return '';
}

function parseChatGptConversation(raw, idx) {
  if (!raw || typeof raw !== 'object' || !raw.mapping) return null;
  const mapping = raw.mapping;
  const chain = [];
  let nodeId = raw.current_node;

  if (nodeId && mapping[nodeId]) {
    const visited = new Set();
    while (nodeId && mapping[nodeId] && !visited.has(nodeId)) {
      visited.add(nodeId);
      chain.push(mapping[nodeId]);
      nodeId = mapping[nodeId].parent;
    }
    chain.reverse();
  } else {
    Object.values(mapping).forEach((n) => chain.push(n));
    chain.sort((a, b) => (a?.message?.create_time ?? 0) - (b?.message?.create_time ?? 0));
  }

  const messages = [];
  for (const node of chain) {
    const msg = node?.message;
    if (!msg) continue;
    const roleRaw = msg?.author?.role;
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue;
    const text = extractChatGptText(msg).trim();
    if (!text) continue;
    messages.push({
      role: roleRaw,
      text,
      timestamp: parseSafeTimestamp(msg.create_time, true),
    });
  }

  return {
    id: String(raw.id || raw.conversation_id || `cgpt-${idx}`),
    source: 'ChatGPT',
    title: String(raw.title || `Untitled Chat #${idx + 1}`),
    createdAt: parseSafeTimestamp(raw.create_time, true),
    updatedAt: parseSafeTimestamp(raw.update_time, true),
    messages,
  };
}

function parseClaudeConversation(raw, idx) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.chat_messages)) return null;
  const messages = [];
  for (const m of raw.chat_messages) {
    if (!m || typeof m !== 'object') continue;
    const role =
      m.sender === 'human' || m.role === 'user'
        ? 'user'
        : m.sender === 'system' || m.role === 'system'
          ? 'system'
          : 'assistant';
    let text = '';
    if (typeof m.text === 'string' && m.text.trim()) {
      text = m.text.trim();
    } else if (Array.isArray(m.content)) {
      text = m.content
        .map((c) => (typeof c?.text === 'string' ? c.text : ''))
        .filter(Boolean)
        .join('\n')
        .trim();
    }
    if (!text) continue;
    messages.push({
      role,
      text,
      timestamp: parseSafeTimestamp(m.created_at),
    });
  }

  return {
    id: String(raw.uuid || raw.id || `claude-${idx}`),
    source: 'Claude',
    title: String(raw.name || raw.title || `Claude Chat #${idx + 1}`),
    createdAt: parseSafeTimestamp(raw.created_at),
    updatedAt: parseSafeTimestamp(raw.updated_at),
    messages,
  };
}

export function parseConversationsJson(jsonText) {
  const data = JSON.parse(jsonText);
  const arr = Array.isArray(data) ? data : Array.isArray(data?.conversations) ? data.conversations : [data];
  const results = [];

  arr.forEach((item, idx) => {
    const cgpt = parseChatGptConversation(item, idx);
    if (cgpt && cgpt.messages.length > 0) {
      results.push(cgpt);
      return;
    }
    const claude = parseClaudeConversation(item, idx);
    if (claude && claude.messages.length > 0) {
      results.push(claude);
      return;
    }
    if (item && Array.isArray(item.messages)) {
      const msgs = item.messages
        .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
        .map((m) => ({
          role:
            m.role === 'user' || m.role === 'human'
              ? 'user'
              : m.role === 'system'
                ? 'system'
                : 'assistant',
          text: m.content,
          timestamp: parseSafeTimestamp(m.timestamp ?? m.created_at),
        }));
      if (msgs.length > 0) {
        results.push({
          id: String(item.id || `chat-${idx}`),
          source: 'Generic',
          title: String(item.title || `Conversation #${idx + 1}`),
          createdAt: parseSafeTimestamp(item.created_at ?? item.createdAt),
          updatedAt: parseSafeTimestamp(item.updated_at ?? item.updatedAt),
          messages: msgs,
        });
      }
    }
  });

  results.sort((a, b) => {
    const tb = b.updatedAt ?? b.createdAt ?? 0;
    const ta = a.updatedAt ?? a.createdAt ?? 0;
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });
  return results;
}

export function conversationToMarkdown(conv) {
  const dateStr = formatIsoDate(conv.createdAt);
  const lines = [
    `# ${conv.title}`,
    '',
    `> Source: ${conv.source}${dateStr ? ` · Date: ${dateStr}` : ''} · Messages: ${conv.messages.length}`,
    '',
  ];
  for (const m of conv.messages) {
    const roleTitle = m.role === 'user' ? 'User' : m.role === 'system' ? 'System' : 'Assistant';
    lines.push(`## ${roleTitle}`);
    lines.push('');
    lines.push(m.text);
    lines.push('');
    lines.push('---');
    lines.push('');
  }
  return lines.join('\n');
}

export function conversationsToHtmlArchive(convs) {
  const sections = convs
    .map((c) => {
      const dateStr = formatIsoDate(c.createdAt);
      const msgs = c.messages
        .map(
          (m) =>
            `<div class="msg ${m.role}"><div class="role">${m.role.toUpperCase()}</div><pre>${escapeHtml(m.text)}</pre></div>`
        )
        .join('');
      return `<section><h2>${escapeHtml(c.title)}</h2><p class="meta">${escapeHtml(c.source)}${
        dateStr ? ` · ${dateStr}` : ''
      } · ${c.messages.length} messages</p>${msgs}</section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>AI Chat Archive (${convs.length} conversations)</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 860px; margin: 32px auto; padding: 0 20px; color: #0f172a; line-height: 1.6; }
  section { margin-bottom: 40px; padding-bottom: 24px; border-bottom: 2px solid #e2e8f0; }
  .meta { color: #64748b; font-size: 0.85rem; }
  .msg { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin: 10px 0; }
  .msg.user { background: #f0fdfa; border-color: #99f6e4; }
  .msg.assistant { background: #f8fafc; }
  .msg.system { background: #fefce8; border-color: #fde68a; }
  .role { font-size: 0.72rem; font-weight: 700; color: #475569; margin-bottom: 6px; }
  pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-family: inherit; }
</style>
</head>
<body>
<h1>AI Chat Archive (${convs.length})</h1>
${sections}
</body>
</html>`;
}
