'use client';

import { useEffect, useState } from 'react';
import { api, AiAgent } from '@/lib/api';

export default function AiPage() {
  const [agent, setAgent] = useState<AiAgent | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    name: '',
    behaviorPrompt: '',
    tone: '',
    rules: '',
  });

  useEffect(() => {
    api.aiAgents()
      .then((agents) => {
        if (agents.length > 0) {
          const a = agents[0];
          setAgent(a);
          setForm({
            name: a.name,
            behaviorPrompt: a.behaviorPrompt,
            tone: a.tone ?? '',
            rules: a.rules ?? '',
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    setSaved(false);
    try {
      if (agent) {
        const updated = await api.updateAgent(agent.id, form);
        setAgent(updated);
      } else {
        const created = await api.createAgent({ ...form, isActive: true });
        setAgent(created);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-full text-slate-500 text-sm">Carregando…</div>;
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto px-6 py-8">
        <div className="mb-6">
          <h1 className="text-base font-semibold text-white mb-1">Agente de IA</h1>
          <p className="text-slate-500 text-sm">Configure como a IA deve se comportar no atendimento.</p>
        </div>

        <div className="space-y-5">
          <Field label="Nome do agente">
            <input
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ex: Assistente Comercial"
              className={INPUT}
            />
          </Field>

          <Field label="Tom de voz">
            <input
              value={form.tone}
              onChange={(e) => setForm((p) => ({ ...p, tone: e.target.value }))}
              placeholder="Ex: amigável e profissional"
              className={INPUT}
            />
          </Field>

          <Field label="Mensagem inicial / comportamento" hint="System prompt. Descreva quem é a IA e o que ela deve fazer.">
            <textarea
              value={form.behaviorPrompt}
              onChange={(e) => setForm((p) => ({ ...p, behaviorPrompt: e.target.value }))}
              rows={6}
              placeholder={`Você é um assistente comercial especializado em galpões de lona. Seu objetivo é qualificar leads e agendar visitas...`}
              className={`${INPUT} resize-none`}
            />
          </Field>

          <Field label="Regras adicionais" hint="Opcional. Ex: Nunca mencione concorrentes. Sempre peça o CNPJ ao final.">
            <textarea
              value={form.rules}
              onChange={(e) => setForm((p) => ({ ...p, rules: e.target.value }))}
              rows={3}
              placeholder="Ex: Sempre confirme o nome e telefone do lead antes de encerrar."
              className={`${INPUT} resize-none`}
            />
          </Field>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={save}
              disabled={saving || !form.name || !form.behaviorPrompt}
              className="px-5 py-2 bg-green-500 hover:bg-green-600 disabled:opacity-40 text-black text-sm font-semibold rounded-lg transition-colors"
            >
              {saving ? 'Salvando…' : agent ? 'Salvar alterações' : 'Criar agente'}
            </button>
            {saved && <span className="text-green-400 text-sm">✓ Salvo</span>}
          </div>

          {agent && (
            <div className={`inline-flex items-center gap-2 mt-2 text-xs px-3 py-1.5 rounded-full border ${
              agent.isActive
                ? 'bg-green-500/10 border-green-500/20 text-green-400'
                : 'bg-slate-800 border-slate-700 text-slate-500'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${agent.isActive ? 'bg-green-400' : 'bg-slate-500'}`} />
              {agent.isActive ? 'Agente ativo' : 'Agente inativo'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const INPUT = 'w-full bg-[#0f1117] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-green-500 transition-colors';

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-300 mb-1.5">{label}</label>
      {hint && <p className="text-xs text-slate-500 mb-2">{hint}</p>}
      {children}
    </div>
  );
}
