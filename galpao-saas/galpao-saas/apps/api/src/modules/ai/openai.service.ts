import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

const EMBEDDING_MODEL = 'text-embedding-3-small';
const EMBEDDING_DIMS = 1536;
const MAX_CONTEXT_MESSAGES = 10;
const MAX_CONTEXT_CHARS = 8000;

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

@Injectable()
export class OpenAiService {
  private readonly logger = new Logger(OpenAiService.name);
  private readonly client: OpenAI;
  private readonly chatModel: string;

  constructor(config: ConfigService) {
    this.client = new OpenAI({ apiKey: config.getOrThrow('OPENAI_API_KEY') });
    this.chatModel = config.get('OPENAI_CHAT_MODEL', 'gpt-4o-mini');
  }

  async embed(text: string): Promise<number[]> {
    const res = await this.client.embeddings.create({
      model: EMBEDDING_MODEL,
      input: text.slice(0, 8000), // limite de segurança
      dimensions: EMBEDDING_DIMS,
    });
    return res.data[0].embedding;
  }

  async chat(messages: ChatMessage[]): Promise<string> {
    const res = await this.client.chat.completions.create({
      model: this.chatModel,
      messages,
      max_tokens: 500,
      temperature: 0.5,
    });
    return res.choices[0].message.content ?? '';
  }

  buildConversationContext(
    history: { direction: string; content: string; senderType: string }[],
  ): ChatMessage[] {
    return history
      .slice(-MAX_CONTEXT_MESSAGES)
      .filter((m) => m.content.length < MAX_CONTEXT_CHARS)
      .map((m) => ({
        role: m.direction === 'INBOUND' ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }));
  }
}
