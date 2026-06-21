import React, { useEffect, useState } from 'react';
import { Bell, Send, Users } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function NotificacoesView() {
  const [corretores, setCorretores] = useState<any[]>([]);
  const [form, setForm] = useState({ titulo: '', mensagem: '', tipo: 'info', alvo: 'todos', email: false });
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState('');

  useEffect(() => {
    fetch(`${API}/corretores`).then(r => r.ok ? r.json() : []).then(setCorretores).catch(() => {});
  }, []);

  const enviar = async () => {
    if (!form.titulo || !form.mensagem) return alert('Preencha título e mensagem.');
    setEnviando(true); setOk('');
    const res = await fetch(`${API}/notificacoes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    setEnviando(false);
    if (res.ok) { const d = await res.json(); setOk(`Notificação enviada para ${d.enviadas} corretor(es).`); setForm({ ...form, titulo: '', mensagem: '' }); setTimeout(() => setOk(''), 4000); }
    else { const e = await res.json().catch(() => ({})); alert(e.error || 'Erro ao enviar.'); }
  };

  const corretoresLista = corretores.filter(c => c.role === 'corretor');

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 720 }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><Bell className="lucide icon-lg" style={{ marginRight: '12px', color: '#f59e0b' }} />Notificações</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Envie avisos para os corretores. Eles recebem no sininho do painel.</p>
      </div>

      <div className="config-card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', gap: '16px', marginBottom: '16px' }}>
          <div style={{ flex: 1 }}>
            <label style={lbl}><Users size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />Destinatário</label>
            <select style={inp} value={form.alvo} onChange={e => setForm({ ...form, alvo: e.target.value })}>
              <option value="todos">Todos os corretores</option>
              {corretoresLista.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={lbl}>Tipo</label>
            <select style={inp} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
              <option value="info">Informativo</option>
              <option value="aviso">Aviso</option>
              <option value="financeiro">Financeiro</option>
            </select>
          </div>
        </div>

        <label style={lbl}>Título</label>
        <input style={inp} value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} placeholder="Ex: Nova tabela disponível" />

        <label style={{ ...lbl, marginTop: '16px' }}>Mensagem</label>
        <textarea style={{ ...inp, minHeight: 130, fontFamily: 'inherit' }} value={form.mensagem} onChange={e => setForm({ ...form, mensagem: e.target.value })} placeholder="Escreva o aviso para os corretores…" />

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px', fontSize: '14px', color: '#334155', cursor: 'pointer' }}>
          <input type="checkbox" checked={form.email} onChange={e => setForm({ ...form, email: e.target.checked })} /> Enviar também por e-mail (precisa do SMTP configurado)
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '20px' }}>
          <button onClick={enviar} disabled={enviando} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Send size={18} /> {enviando ? 'Enviando…' : 'Enviar notificação'}</button>
          {ok && <span style={{ color: '#10b981', fontWeight: 600, fontSize: '14px' }}>{ok}</span>}
        </div>
      </div>
    </div>
  );
}

const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' };
const inp: React.CSSProperties = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' };
