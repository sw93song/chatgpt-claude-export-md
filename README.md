# chatgpt-claude-export-md

Zero-dependency parser and CLI to convert **ChatGPT (OpenAI)** and **Claude (Anthropic)** `conversations.json` backups into clean **Markdown (`.md`)** files ready for **Obsidian / Notion** or a self-contained printable **HTML archive**.

Everything runs 100% locally — your private chats never leave your machine.

> **No-Install Browser Demo:** Want to browse, search, and export your `conversations.json` directly in your browser without installing Node.js?
> Open the live local web app at **[tools.gyrebay.com/chat-export/](https://tools.gyrebay.com/chat-export/)** ([한국어](https://tools.gyrebay.com/ko/chat-export/) · [Español](https://tools.gyrebay.com/es/chat-export/) · [日本語](https://tools.gyrebay.com/ja/chat-export/)).

## Where to Get `conversations.json`

| Platform | Export Menu Path | Target File Inside ZIP |
| :--- | :--- | :--- |
| **ChatGPT (OpenAI)** | `Settings → Data Controls → Export Data` | `conversations.json` (tree `mapping` + `current_node`) |
| **Claude (Anthropic)** | `Settings → Privacy → Export Data` | `conversations.json` (`chat_messages` array) |

## CLI Usage

```bash
# Convert every thread in conversations.json into dated Markdown files for Obsidian/Notion
node bin/cli.mjs conversations.json --out ./obsidian-notes --format md

# Filter by keyword and export a single self-contained HTML archive
node bin/cli.mjs conversations.json --search "PostgreSQL" --format html --out ./pg-chats.html
```

## Library Usage

```js
import { readFileSync } from 'node:fs';
import { parseConversationsJson, conversationToMarkdown, conversationsToHtmlArchive } from './src/index.mjs';

const raw = readFileSync('conversations.json', 'utf8');
const conversations = parseConversationsJson(raw);

console.log(`Parsed ${conversations.length} conversations`);
const md = conversationToMarkdown(conversations[0]);
const html = conversationsToHtmlArchive(conversations);
```

## Run Tests

```bash
npm test
```

## Related Local Privacy Tools

This parser powers the offline chat backup viewer on **[GyreBay Tools](https://tools.gyrebay.com/)** ([gyrebay.com](https://gyrebay.com/)).

## License

MIT
