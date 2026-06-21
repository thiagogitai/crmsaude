import React, { useEffect, useState } from 'react';
import { LifeBuoy, Plus, ChevronDown, Trash2, Edit3, X, Search, MessageCircle } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function SuporteView() {
  const [faqs, setFaqs] = useState<any[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [modal, setModal] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const [form, setForm] = useState({ pergunta: '', resposta: '', categoria: '', ordem: 0 });
  let role = 'corretor'; try { role = JSON.parse(localStorage.getItem('user') || '{}').role || 'corretor'; } catch {}
  const isGestor = role === 'admin' || role === 'superadmin';

  const carregar = () => fetch(`${API}/faq`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setFaqs(d)).catch(() => {});
  useEffect(() => { carregar(); }, []);

  const abrir = (f?: any) => { setEdit(f || null); setForm(f ? { pergunta: f.pergunta, resposta: f.resposta, categoria: f.categoria || '', ordem: f.ordem || 0 } : { pergunta: '', resposta: '', categoria: '', ordem: 0 }); setModal(true); };
  const salvar = async () => {
    if (!form.pergunta || !form.resposta) { alert('Preencha pergunta e resposta.'); return; }
    const url = edit ? `${API}/faq/${edit.id}` : `${API}/faq`;
    const r = await fetch(url, { method: edit ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) { setModal(false); carregar(); } else alert('Erro ao salvar.');
  };
  const excluir = async (id: string) => { if (!window.confirm('Excluir?')) return; const r = await fetch(`${API}/faq/${id}`, { method: 'DELETE' }); if (r.ok) carregar(); };

  const filtradas = faqs.filter(f => !busca || (f.pergunta || '').toLowerCase().includes(busca.toLowerCase()) || (f.resposta || '').toLowerCase().includes(busca.toLowerCase()));
  const inp: React.CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' };
  const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px', marginTop: '14px' };

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 860, margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="view-title"><LifeBuoy className="lucide icon-lg" style={{ marginRight: '12px' }} />Suporte & Ajuda</h1>
          <p className="subtitle" style={{ marginTop: '8px' }}>Perguntas frequentes e canais de atendimento.</p>
        </div>
        {isGestor && <button onClick={() => abrir()} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}><Plus size={16} /> Nova Pergunta</button>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px 14px', marginBottom: '20px' }}>
        <Search size={16} color="#94a3b8" /><input placeholder="Buscar na ajuda..." value={busca} onChange={e => setBusca(e.target.value)} style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '14px' }} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtradas.map(f => (
          <div key={f.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
            <div onClick={() => setAberto(aberto === f.id ? null : f.id)} style={{ padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
              <span style={{ fontWeight: 700, color: '#0f172a' }}>{f.pergunta}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {isGestor && <><Edit3 size={15} color="#64748b" onClick={(e) => { e.stopPropagation(); abrir(f); }} /><Trash2 size={15} color="#ef4444" onClick={(e) => { e.stopPropagation(); excluir(f.id); }} /></>}
                <ChevronDown size={18} color="#94a3b8" style={{ transform: aberto === f.id ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
              </div>
            </div>
            {aberto === f.id && <div style={{ padding: '0 18px 18px', color: '#475569', fontSize: '14px', lineHeight: 1.6, whiteSpace: 'pre-wrap', borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>{f.resposta}</div>}
          </div>
        ))}
        {filtradas.length === 0 && <div style={{ color: '#94a3b8', padding: '24px', textAlign: 'center' }}>Nenhuma pergunta cadastrada ainda.</div>}
      </div>

      <div style={{ marginTop: 28, background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
        <MessageCircle size={22} color="#16a34a" />
        <div><div style={{ fontWeight: 700, color: '#166534' }}>Precisa de mais ajuda?</div><div style={{ fontSize: 13, color: '#15803d' }}>Fale com o suporte pelo WhatsApp no botão verde do topo.</div></div>
      </div>

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', borderRadius: 16, width: '100%', maxWidth: 520, padding: 28, position: 'relative' }}>
            <button onClick={() => setModal(false)} style={{ position: 'absolute', top: 18, right: 18, background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={22} /></button>
            <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800 }}>{edit ? 'Editar' : 'Nova'} Pergunta</h2>
            <label style={lbl}>Pergunta</label><input style={inp} value={form.pergunta} onChange={e => setForm({ ...form, pergunta: e.target.value })} />
            <label style={lbl}>Resposta</label><textarea style={{ ...inp, minHeight: 120 }} value={form.resposta} onChange={e => setForm({ ...form, resposta: e.target.value })} />
            <label style={lbl}>Categoria (opcional)</label><input style={inp} value={form.categoria} onChange={e => setForm({ ...form, categoria: e.target.value })} />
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
