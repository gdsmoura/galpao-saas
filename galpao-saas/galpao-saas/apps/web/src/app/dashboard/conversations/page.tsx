'use client';

import { useEffect, useRef, useState } from 'react';
import { api, Conversation, Message } from '@/lib/api';

const MODE_LABELS: Record<string, { label: string; color: string }> = {
  AUTO: { label: 'IA ativa', color: 'text-green-400' },
  HUMAN: { label: 'Humano', color: 'text-blue-400' },
  OFF: { label: 'IA off', color: 'text-slate-500' },
};

function timeAgo(date: string | null) {
  if (!date) return '';
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const myId = typeof window !== 'undefined' ? localStorage.getItem('userId') : null;

  useEffect(() => {
    api.conversations().then(setConversations).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selected) return;
    api.conversation(selected.id).then((c) => {
      setSelected(c);
      setConversations((prev) => prev.map((x) => (x.id === c.id ? c : x)));
    });
  }, [selected?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selected?.messages]);

  async function send() {
    if (!selected || !text.trim()) return;
    setSending(true);
    try {
      const msg = await api.sendMessage(selected.id, text.trim());
      setText('');
      setSelected((prev) =>
        prev ? { ...prev, messages: [...(prev.messages ?? []), msg] } : prev,
      );
    } finally {
      setSending(false);
    }
  }

  async function toggleMode() {
    if (!selected) return;
    const next = selected.aiMode === 'HUMAN' ? 'AUTO' : 'HUMAN';
    const updated = await api.setAiMode(selected.id, next) as Conversation;
    setSelected(updated);
    setConversations((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
  }

  return (
    <div className="flex h-full">
      {/* Lista de conversas */}
      <div className="w-72 flex-shrink-0 border-r border-slate-800 flex flex-col">
        <div className="p-4 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-white">Conversas</h2>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 && (
            <p className="text-slate-500 text-xs text-center mt-8">Nenhuma conversa</p>
          )}
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelected(c)}
              className={`w-full text-left px-4 py-3 border-b border-slate-800/50 hover:bg-slate-800/50 transition-colors ${
                selected?.id === c.id ? 'bg-slate-800' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-sm text-white font-medium truncate">{c.contact.name}</span>
                <span className="text-xs text-slate-500 flex-shrink-0 ml-2">{timeAgo(c.lastMessageAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs ${MODE_LABELS[c.aiMode]?.color}`}>
                  {MODE_LABELS[c.aiMode]?.label}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-xs text-slate-500 truncate">{c.contact.phone}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Conversa */}
      {selected ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
            <div>
              <p className="text-sm font-semibold text-white">{selected.contact.name}</p>
              <p className="text-xs text-slate-500">{selected.contact.phone}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs ${MODE_LABELS[selected.aiMode]?.color}`}>
                {MODE_LABELS[selected.aiMode]?.label}
              </span>
              <button
                onClick={toggleMode}
                className="text-xs px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-green-500 hover:text-green-400 transition-colors"
              >
                {selected.aiMode === 'HUMAN' ? 'Devolver para IA' : 'Assumir conversa'}
              </button>
            </div>
          </div>

          {/* Mensagens */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {(selected.messages ?? []).map((msg) => (
              <MessageBubble key={msg.id} msg={msg} />
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-slate-800 flex gap-2 flex-shrink-0">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
              placeholder="Mensagem…"
              className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-green-500 transition-colors"
            />
            <button
              onClick={send}
              disabled={sending || !text.trim()}
              className="px-4 py-2 bg-green-500 hover:bg-green-600 disabled:opacity-40 text-black text-sm font-semibold rounded-lg transition-colors"
            >
              Enviar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-slate-600 text-sm">Selecione uma conversa</p>
        </div>
      )}
    </div>
  );
}

function MessageBubble({ msg }: { msg: Message }) {
  const isOut = msg.direction === 'OUTBOUND';
  const isAi = msg.senderType === 'AI';

  return (
    <div className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[70%] rounded-xl px-3 py-2 text-sm ${
          isOut
            ? isAi
              ? 'bg-blue-600/30 border border-blue-500/30 text-blue-100'
              : 'bg-green-600/30 border border-green-500/30 text-green-100'
            : 'bg-slate-800 text-slate-100'
        }`}
      >
        {isAi && (
          <p className="text-xs text-blue-400 mb-1 font-medium">🤖 IA</p>
        )}
        <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
        <p className="text-xs mt-1 opacity-40 text-right">
          {new Date(msg.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  );
}
