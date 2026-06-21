import React, { useEffect, useState } from 'react';
import { FileText, Plus, Trash2, Check, X } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function CatalogoDocumentosView() {
  const [tipos, setTipos] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ nome: '', obrigatorio: true, ordem: '' });

  let meuRole = 'corretor';
  try { meuRole = (JSON.parse(localStorage.getItem('user') || '{}').role) || 'corretor'; } catch { /* ignore */ }
  const isSuper = meuRole === 'superadmin';

  const carregar = () => fetch(`${API}/tipos-documento`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setTipos(d)).catch(() => {});
  useEffect(() => { carregar(); }, []);

  const salvar = async () => {
    if (!form.nome) return alert('Informe o nome do documento.');
    const res = await fetch(`${API}/tipos-documento`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!res.ok) { const e = await res.json().catch(() => ({})); return alert(e.error || 'Erro.'); }
    setModal(false); setForm({ nome: '', obrigatorio: true, ordem: '' }); carregar();
  };
  const remover = async (t: any) => {
    if (!window.confirm(`Remover "${t.nome}" do catálogo?`)) return;
    await fetch(`${API}/tipos-documento/${t.id}`, { method: 'DELETE' });
    carregar();
  };

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 760 }}>
      <div className="view-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="view-title"><FileText className="lucide icon-lg" style={{ marginRight: '12px' }} />Catálogo de Documentos</h1>
          <p className="subtitle" style={{ marginTop: '8px' }}>Lista-mestre dos documentos exigidos dos clientes. Usada para calcular as pendências.</p>
        </div>
        {isSuper && <button onClick={() => setModal(true)} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Plus size={18} /> Novo tipo</button>}
      </div>

      <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead><tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
            <th style={th}>Documento</th><th style={th}>Obrigatório</th>{isSuper && <th style={{ ...th, textAlign: 'right' }}>Ações</th>}
          </tr></thead>
          <tbody>
            {tipos.length === 0 && <tr><td colSpan={3} style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Nenhum documento no catálogo{isSuper ? ' — clique em "Novo tipo".' : '.'}</td></tr>}
            {tipos.map(t => (
              <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '14px 16px', fontWeight: 600, color: '#1e293b' }}>{t.nome}</td>
                <td style={{ padding: '14px 16px' }}>
                  {t.obrigatorio
                    ? <span style={{ background: '#fee2e2', color: '#b91c1c', padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 600 }}>Obrigatório</span>
                    : <span style={{ background: '#f1f5f9', color: '#475569', padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 600 }}>Opcional</span>}
                </td>
                {isSuper && <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                  <button onClick={() => remover(t)} style={{ background: 'rgba(239,68,68,0.1)', border: 'none', color: '#dc2626', padding: '8px', borderRadius: '6px', cursor: 'pointer' }}><Trash2 size={16} /></button>
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '24px' }}>
          <div style={{ background: '#fff', borderRadius: '16px', width: '100%', maxWidth: '420px', padding: '32px', position: 'relative' }}>
            <button onClick={() => setModal(false)} style={{ position: 'absolute', top: '24px', right: '24px', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={24} /></button>
            <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', color: '#0f172a' }}>Novo tipo de documento</h2>
            <label style={lbl}>Nome *</label>
            <input style={inp} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: RG, CPF, Comprovante de residência" />
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px', cursor: 'pointer', fontSize: '14px', color: '#334155' }}>
              <input type="checkbox" checked={form.obrigatorio} onChange={e => setForm({ ...form, obrigatorio: e.target.checked })} /> Documento obrigatório
            </label>
            <div style={{ display: 'flex', gap: '12px', marginTop: '28px' }}>
              <button onClick={() => setModal(false)} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={salvar} style={{ flex: 2, padding: '12px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 600, cursor: 'pointer', display: 'flex', justifyContent: 'center', gap: '8px' }}><Check size={18} /> Adicionar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const th: React.CSSProperties = { padding: '14px 16px', fontSize: '13px', color: '#64748b', fontWeight: 600 };
const lbl: React.CSSProperties = { display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' };
const inp: React.CSSProperties = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' };
