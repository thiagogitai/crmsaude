import React, { useEffect, useState } from 'react';
import { MessageSquare, Plus, Trash2, Edit3, X, Zap } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function RespostasRapidasView() {
  const [itens, setItens] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const [form, setForm] = useState({ atalho: '', titulo: '', texto: '' });
  let role = 'corretor'; try { role = JSON.parse(localStorage.getItem('user') || '{}').role || 'corretor'; } catch {}
  const isGestor = role === 'admin' || role === 'superadmin';

  const carregar = () => fetch(`${API}/respostas-rapidas`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setItens(d)).catch(() => {});
  useEffect(() => { carregar(); }, []);

  const abrir = (it?: any) => { setEdit(it || null); setForm(it ? { atalho: it.atalho || '', titulo: it.titulo, texto: it.texto } : { atalho: '', titulo: '', texto: '' }); setModal(true); };
  const salvar = async () => {
    if (!form.titulo || !form.texto) { alert('Título e texto são obrigatórios.'); return; }
    const url = edit ? `${API}/respostas-rapidas/${edit.id}` : `${API}/respostas-rapidas`;
    const r = await fetch(url, { method: edit ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) { setModal(false); carregar(); } else alert('Erro ao salvar.');
  };
  const excluir = async (id: string) => { if (!window.confirm('Excluir?')) return; const r = await fetch(`${API}/respostas-rapidas/${id}`, { method: 'DELETE' }); if (r.ok) carregar(); };

  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 1000, margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="view-title"><MessageSquare className="lucide icon-lg" style={{ marginRight: '12px' }} />Respostas Rápidas</h1>
          <p className="subtitle" style={{ marginTop: '8px' }}>Modelos de mensagem para usar no chat do WhatsApp.</p>
        </div>
        {isGestor && <button onClick={() => abrir()} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}><Plus size={16} /> Nova Resposta</button>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '14px' }}>
        {itens.map(it => (
          <div key={it.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}><Zap size={15} color="#f59e0b" />{it.titulo}</div>
              {isGestor && <div style={{ display: 'flex', gap: '6px' }}>
                <button onClick={() => abrir(it)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}><Edit3 size={15} /></button>
                <button onClick={() => excluir(it.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><Trash2 size={15} /></button>
              </div>}
            </div>
            {it.atalho && <span style={{ fontSize: '11px', background: '#eef2ff', color: '#3730a3', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>{it.atalho}</span>}
            <p style={{ margin: '10px 0 0', fontSize: '13px', color: '#475569', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{it.texto}</p>
          </div>
        ))}
        {itens.length === 0 && <div style={{ color: '#94a3b8', padding: '20px' }}>Nenhuma resposta rápida ainda.</div>}
      </div>

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 480, padding: 28, position: 'relative' }}>
            <button onClick={() => setModal(false)} style={{ position: 'absolute', top: 18, right: 18, background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={22} /></button>
            <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}>{edit ? 'Editar' : 'Nova'} Resposta Rápida</h2>
            <label style={lbl}>Título</label><input style={inp} value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} placeholder="Ex: Saudação" />
            <label style={lbl}>Atalho (opcional)</label><input style={inp} value={form.atalho} onChange={e => setForm({ ...form, atalho: e.target.value })} placeholder="/ola" />
            <label style={lbl}>Texto da mensagem</label><textarea style={{ ...inp, minHeight: 100 }} value={form.texto} onChange={e => setForm({ ...form, texto: e.target.value })} placeholder="Olá! Como posso ajudar?" />
            <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
              <button onClick={() => setModal(false)} style={{ flex: 1, padding: 12, borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={salvar} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
