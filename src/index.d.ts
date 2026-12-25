export interface ParsedMessage {
  role: 'user' | 'assistant' | 'system';
  text: string;
  timestamp?: number;
}

export interface ParsedConversation {
  id: string;
  source: 'ChatGPT' | 'Claude' | 'Generic';
  title: string;
  createdAt?: number;
  updatedAt?: number;
  messages: ParsedMessage[];
}

export declare function formatIsoDate(ts?: number): string;
export declare function sanitizeExportFilename(title: string, fallback?: string): string;
export declare function parseConversationsJson(jsonText: string): ParsedConversation[];
export declare function conversationToMarkdown(conv: ParsedConversation): string;
export declare function conversationsToHtmlArchive(convs: ParsedConversation[]): string;
