'use client';

import { useEffect, useState } from 'react';
import { api, Contact } from '@/lib/api';

const STATUS_COLORS: Record<string, string> = {
  LEAD: 'bg-yellow-500/10 text-yellow-400',
  QUALIFIED: 'bg-blue-500/10 text-blue-400',
  CUSTOMER: 'bg-green-500/10 text-green-400',
  LOST: 'bg-red-500/10 text-red-400',
};

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.contacts()
      .then(setContacts)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search),
  );

  async function createContact() {
    if (!form.name || !form.phone) return;
    setSaving(true);
    try {
      const c = await api.createContact(form);
      setContacts((prev) => [c, ...prev]);
      setForm({ name: '', phone: '', email: '' });
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
        <h1 className="text-base font-semibold text-white">Contatos</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="text-xs px-3 py-1.5 bg-green-500 hover:bg-green-600 text-black font-semibold rounded-lg transition-colors"
        >
          + Novo contato
        </button>
      </div>

      {/* Formulário inline */}
      {showForm && (
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-800/30 flex gap-3 flex-wrap">
          {(['name', 'phone', 'email'] as const).map((field) => (
            <input
              key={field}
              value={form[field]}
              onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.value }))}
              placeholder={{ name: 'Nome*', phone: 'Telefone* (+5551...)', email: 'E-mail' }[field]}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-green-500 transition-colors"
            />
          ))}
          <button
            onClick={createContact}
            disabled={saving}
            className="px-4 py-2 bg-green-500 hover:bg-green-600 disabled:opacity-40 text-black text-sm font-semibold rounded-lg transition-colors"
          >
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
          <button onClick={() => setShowForm(false)} className="text-slate-500 text-sm hover:text-white px-2">
            Cancelar
          </button>
        </div>
      )}

      {/* Busca */}
      <div className="px-6 py-3 border-b border-slate-800 flex-shrink-0">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome ou telefone…"
          className="w-full max-w-sm bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-green-500 transition-colors"
        />
      </div>

      {/* Tabela */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <p className="text-slate-500 text-sm text-center mt-10">Carregando…</p>
        ) : filtered.length === 0 ? (
          <p className="text-slate-600 text-sm text-center mt-10">Nenhum contato encontrado</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 border-b border-slate-800">
                <th className="text-left px-6 py-3 font-medium">Nome</th>
                <th className="text-left px-4 py-3 font-medium">Telefone</th>
                <th className="text-left px-4 py-3 font-medium">E-mail</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-left px-4 py-3 font-medium">Origem</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                  <td className="px-6 py-3 text-white font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-slate-400 font-mono text-xs">{c.phone}</td>
                  <td className="px-4 py-3 text-slate-500">{c.email ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[c.status] ?? 'text-slate-500'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{c.source ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
