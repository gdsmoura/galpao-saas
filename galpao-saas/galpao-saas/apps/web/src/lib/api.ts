const BASE = '/api/v1';

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? 'Erro na requisição');
  }

  return res.json();
}

export const api = {
  // Auth
  login: (body: { companySlug: string; email: string; password: string }) =>
    req<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  me: () => req<User>('/auth/me'),

  // Conversations
  conversations: () => req<Conversation[]>('/conversations'),
  conversation: (id: string) => req<Conversation>(`/conversations/${id}`),
  setAiMode: (id: string, aiMode: string) =>
    req(`/conversations/${id}/ai-mode`, { method: 'PATCH', body: JSON.stringify({ aiMode }) }),
  assignConversation: (id: string, agentId: string | null) =>
    req(`/conversations/${id}/assign`, { method: 'PATCH', body: JSON.stringify({ agentId }) }),

  // Messages
  sendMessage: (conversationId: string, text: string) =>
    req<Message>(`/whatsapp/conversations/${conversationId}/send`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // Contacts
  contacts: () => req<Contact[]>('/contacts'),
  createContact: (body: Partial<Contact>) =>
    req<Contact>('/contacts', { method: 'POST', body: JSON.stringify(body) }),

  // AI
  aiAgents: () => req<AiAgent[]>('/ai/agents'),
  updateAgent: (id: string, body: Partial<AiAgent>) =>
    req<AiAgent>(`/ai/agents/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  createAgent: (body: Partial<AiAgent>) =>
    req<AiAgent>('/ai/agents', { method: 'POST', body: JSON.stringify(body) }),
};

// ── Tipos ─────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  companyId: string;
  company: { id: string; name: string; slug: string };
}

export interface Contact {
  id: string;
  name: string;
  phone: string;
  email?: string;
  status: string;
  source?: string;
}

export interface Message {
  id: string;
  content: string;
  direction: 'INBOUND' | 'OUTBOUND';
  senderType: 'CONTACT' | 'USER' | 'AI' | 'SYSTEM';
  type: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  status: string;
  aiMode: 'AUTO' | 'HUMAN' | 'OFF';
  channel: string;
  lastMessageAt: string | null;
  contact: { id: string; name: string; phone: string };
  agent?: { id: string; name: string } | null;
  messages?: Message[];
}

export interface AiAgent {
  id: string;
  name: string;
  behaviorPrompt: string;
  tone?: string;
  rules?: string;
  isActive: boolean;
}
