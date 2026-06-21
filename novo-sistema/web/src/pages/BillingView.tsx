import React, { useState, useEffect } from 'react';
import { CreditCard, Plus, Pencil, Trash2, X, Check, Crown } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

interface Plano { id: string; nome: string; valor: number; ciclo: string; descricao?: string; recursos?: string; ativo: boolean; ordem?: number; }

const ST: Record<string, [string, string, string]> = {
  ativo: ['#dcfce7', '#166534', 'Ativo'], trial: ['#dbeafe', '#1d4ed8', 'Em teste'],
  pendente: ['#fef3c7', '#b45309', 'Pendente'], suspenso: ['#fee2e2', '#b91c1c', 'Suspenso'], inativo: ['#f1f5f9', '#475569', 'Inativo'],
};

export default function BillingView() {
  const [aba, setAba] = useState<'planos' | 'mensalidades'>('planos');
  const [planos, setPlanos] = useState<Plano[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ nome: '', valor: '', ciclo: 'mensal', descricao: '', recursos: '', ordem: '', tipo: 'corretor' });

  let meuRole = 'corretor';
  try { meuRole = (JSON.parse(localStorage.getItem('user') || '{}').role) || 'corretor'; } catch { /* ignore */ }
  const isSuper = meuRole === 'superadmin';

  const carregar = () => {
    fetch(`${API}/planos-assinatura`).then(r => r.ok ? r.json() : []).then(setPlanos).catch(() => {});
    fetch(`${API}/corretores`).then(r => r.ok ? r.json() : []).then(setUsuarios).catch(() => {});
  };
  useEffect(() => { carregar(); }, []);

  const abrirNovo = () => { setEditId(null); setForm({ nome: '', valor: '', ciclo: 'mensal', descricao: '', recursos: '', ordem: '', tipo: 'corretor' }); setModal(true); };
  const abrirEdit = (p: Plano) => { setEditId(p.id); setForm({ nome: p.nome, valor: String(p.valor), ciclo: p.ciclo, descricao: p.descricao || '', recursos: p.recursos || '', ordem: p.ordem != null ? String(p.ordem) : '', tipo: (p as any).tipo || 'corretor' }); setModal(true); };

  const salvar = async () => {
    if (!form.nome || !form.valor) return alert('Nome e valor são obrigatórios.');
    const url = editId ? `${API}/planos-assinatura/${editId}` : `${API}/planos-assinatura`;
    const res = await fetch(url, { method: editId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!res.ok) { const e = await res.json().catch(() => ({})); return alert(e.error || 'Erro ao salvar.'); }
    setModal(false); carregar();
  };
  const remover = async (p: Plano) => {
    if (!window.confirm(`Remover o plano "${p.nome}"?`)) return;
    const res = await fetch(`${API}/planos-assinatura/${p.id}`, { method: 'DELETE' });
    if (!res.ok) { const e = await res.json().catch(() => ({})); return alert(e.error || 'Erro.'); }
    carregar();
  };
  const mudarStatusUsuario = async (u: any, status: string) => {
    const acao = status === 'suspenso' ? 'suspender' : 'reativar';
    if (!window.confirm(`Confirmar ${acao} ${u.nome}?`)) return;
    const res = await fetch(`${API}/corretores/${u.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    if (!res.ok) { const e = await res.json().catch(() => ({})); return alert(e.error || 'Erro.'); }
    carregar();
  };

  // Entidades cobráveis: admins + corretores sem admin (standalone)
  const cobraveis = usuarios.filter(u => u.role === 'admin' || (u.role === 'corretor' && !u.admin_id));
  const planoNome = (id?: string) => planos.find(p => p.id === id)?.nome || '—';

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><CreditCard className="lucide icon-lg" style={{ marginRight: '12px' }} />Assinaturas de Corretores & Corretoras</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Planos da plataforma e o status de pagamento da assinatura de cada corretor / corretora.</p>
      </div>

      {/* Abas */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid #e2e8f0' }}>
        {(['planos', 'mensalidades'] as const).map(a => (
          <button key={a} onClick={() => setAba(a)} style={{ padding: '12px 18px', background: 'none', border: 'none', borderBottom: aba === a ? '3px solid var(--primary-color)' : '3px solid transparent', color: aba === a ? 'var(--primary-color)' : '#64748b', fontWeight: 600, cursor: 'pointer' }}>
            {a === 'planos' ? 'Planos de Assinatura' : 'Mensalidades das Assinaturas'}
          </button>
        ))}
      </div>

      {/* ABA PLANOS */}
      {aba === 'planos' && (
        <>
          {isSuper && (
            <div style={{ marginBottom: '20px' }}>
              <button onClick={abrirNovo} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Plus size={18} /> Novo plano</button>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px' }}>
            {planos.length === 0 && <div style={{ color: '#94a3b8', padding: '24px' }}>Nenhum plano cadastrado{isSuper ? ' — clique em "Novo plano".' : '.'}</div>}
            {planos.map(p => (
              <div key={p.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '24px', position: 'relative', opacity: p.ativo ? 1 : 0.6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <Crown size={18} color="#f59e0b" />
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>{p.nome}</h3>
                  <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', padding: '2px 6px', borderRadius: '6px', background: (p as any).tipo === 'corretora' ? '#e0e7ff' : '#dcfce7', color: (p as any).tipo === 'corretora' ? '#3730a3' : '#166534' }}>{(p as any).tipo === 'corretora' ? 'Corretora' : 'Corretor'}</span>
                  {!p.ativo && <span style={{ fontSize: '11px', color: '#94a3b8' }}>(inativo)</span>}
                </div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>R$ {Number(p.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}<span style={{ fontSize: '13px', fontWeight: 500, color: '#64748b' }}>/{p.ciclo}</span></div>
                {p.descricao && <p style={{ fontSize: '13px', color: '#64748b', marginTop: '8px' }}>{p.descricao}</p>}
                {p.recursos && <ul style={{ margin: '12px 0 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {p.recursos.split('\n').filter(Boolean).map((r, i) => <li key={i} style={{ fontSize: '13px', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}><Check size={14} color="#10b981" /> {r}</li>)}
                </ul>}
                {isSuper && (
                  <div style={{ display: 'flex', gap: '8px', marginTop: '18px' }}>
                    <button onClick={() => abrirEdit(p)} style={{ flex: 1, padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#2563eb', cursor: 'pointer', display: 'flex', justifyContent: 'center', gap: '6px' }}><Pencil size={15} /> Editar</button>
                    <button onClick={() => remover(p)} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fff', color: '#dc2626', cursor: 'pointer' }}><Trash2 size={15} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* ABA MENSALIDADES */}
      {aba === 'mensalidades' && (
        <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <th style={th}>Assinante</th><th style={th}>Tipo</th><th style={th}>Plano</th><th style={th}>Status</th>{isSuper && <th style={{ ...th, textAlign: 'right' }}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {cobraveis.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Nenhum assinante.</td></tr>}
              {cobraveis.map(u => {
                const [bg, color, label] = ST[u.status || 'ativo'] || ST.ativo;
                return (
                  <tr key={u.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '14px 16px', fontWeight: 600, color: '#1e293b' }}>{u.nome}<br /><span style={{ fontSize: '12px', color: '#64748b', fontWeight: 400 }}>{u.email || '—'}</span></td>
                    <td style={{ padding: '14px 16px', color: '#475569' }}>{u.role === 'admin' ? 'Admin' : 'Corretor (sozinho)'}</td>
                    <td style={{ padding: '14px 16px', color: '#475569' }}>{planoNome(u.plano_assinatura_id)}</td>
                    <td style={{ padding: '14px 16px' }}><span style={{ background: bg, color, padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 600 }}>{label}</span></td>
                    {isSuper && <td style={{ padding: '14px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {u.status === 'suspenso'
                        ? <button onClick={() => mudarStatusUsuario(u, 'ativo')} style={{ background: '#dcfce7', color: '#166534', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>Reativar</button>
                        : <button onClick={() => mudarStatusUsuario(u, 'suspenso')} style={{ background: '#fee2e2', color: '#b91c1c', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>Suspender</button>}
                    </td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal plano */}
      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '24px' }}>
          <div style={{ background: '#fff', borderRadius: '16px', width: '100%', maxWidth: '460px', padding: '32px', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
            <button onClick={() => setModal(false)} style={{ position: 'absolute', top: '24px', right: '24px', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={24} /></button>
            <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', color: '#0f172a' }}>{editId ? 'Editar plano' : 'Novo plano de assinatura'}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <Campo label="Nome *"><input style={inp} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} placeholder="Ex: Pro" /></Campo>
              <div style={{ display: 'flex', gap: '14px' }}>
                <Campo label="Valor (R$) *"><input type="number" style={inp} value={form.valor} onChange={e => setForm({ ...form, valor: e.target.value })} placeholder="99.00" /></Campo>
                <Campo label="Ciclo"><select style={inp} value={form.ciclo} onChange={e => setForm({ ...form, ciclo: e.target.value })}><option value="mensal">Mensal</option><option value="anual">Anual</option></select></Campo>
              </div>
              <Campo label="Para quem é o plano?">
                <select style={inp} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
                  <option value="corretor">Corretor individual</option>
                  <option value="corretora">Corretora (equipe de corretores)</option>
                </select>
              </Campo>
              <Campo label="Descrição"><input style={inp} value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} placeholder="Resumo do plano" /></Campo>
              <Campo label="Recursos (um por linha)"><textarea style={{ ...inp, minHeight: 90, fontFamily: 'inherit' }} value={form.recursos} onChange={e => setForm({ ...form, recursos: e.target.value })} placeholder={'Cotador ilimitado\nWhatsApp\nSuporte'} /></Campo>
            </div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
              <button onClick={() => setModal(false)} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={salvar} style={{ flex: 2, padding: '12px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>{editId ? 'Salvar' : 'Criar plano'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const th: React.CSSProperties = { padding: '14px 16px', fontSize: '13px', color: '#64748b', fontWeight: 600 };
const inp: React.CSSProperties = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' };
function Campo({ label, children }: { label: string, children: React.ReactNode }) {
  return <div style={{ flex: 1 }}><label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>{label}</label>{children}</div>;
}
