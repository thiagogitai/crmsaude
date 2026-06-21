import React, { useEffect, useState } from 'react';
import { DollarSign, Plus, Check, Trash2, X, Clock } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function FinanceiroCorretorView() {
  const [itens, setItens] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ cliente: '', descricao: '', valor: '', vencimento: '' });

  const carregar = () => fetch(`${API}/financeiro/mensalidades`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setItens(d)).catch(() => {});
  useEffect(() => { carregar(); }, []);

  const salvar = async () => {
    if (!form.cliente || !form.valor) return alert('Cliente e valor são obrigatórios.');
    const res = await fetch(`${API}/financeiro/mensalidades`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (!res.ok) { const e = await res.json().catch(() => ({})); return alert(e.error || 'Erro.'); }
    setModal(false); setForm({ cliente: '', descricao: '', valor: '', vencimento: '' }); carregar();
  };
  const marcarPago = async (m: any) => { await fetch(`${API}/financeiro/mensalidades/${m.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pago: !m.pago }) }); carregar(); };
  const remover = async (m: any) => { if (!window.confirm('Remover?')) return; await fetch(`${API}/financeiro/mensalidades/${m.id}`, { method: 'DELETE' }); carregar(); };

  const recebido = itens.filter(i => i.pago).reduce((s, i) => s + i.valor, 0);
  const aReceber = itens.filter(i => !i.pago).reduce((s, i) => s + i.valor, 0);
  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="view-title"><DollarSign className="lucide icon-lg" style={{ marginRight: '12px' }} />Financeiro dos Clientes</h1>
          <p className="subtitle" style={{ marginTop: '8px' }}>Controle as mensalidades que seus clientes pagam.</p>
        </div>
        <button onClick={() => setModal(true)} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Plus size={18} /> Nova cobrança</button>
      </div>

      <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 180, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px' }}>
          <div style={{ fontSize: '12px', color: '#64748b' }}>Recebido</div><div style={{ fontSize: '22px', fontWeight: 800, color: '#10b981' }}>{fmt(recebido)}</div>
        </div>
        <div style={{ flex: 1, minWidth: 180, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px' }}>
          <div style={{ fontSize: '12px', color: '#64748b' }}>A receber</div><div style={{ fontSize: '22px', fontWeight: 800, color: '#f59e0b' }}>{fmt(aReceber)}</div>
        </div>
      </div>

      <div className="config-card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead><tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
            <th style={th}>Cliente</th><th style={th}>Descrição</th><th style={th}>Vencimento</th><th style={th}>Valor</th><th style={th}>Status</th><th style={{ ...th, textAlign: 'right' }}>Ações</th>
          </tr></thead>
          <tbody>
            {itens.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Nenhuma cobrança cadastrada.</td></tr>}
            {itens.map(m => (
              <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '14px 16px', fontWeight: 600, color: '#1e293b' }}>{m.cliente}</td>
                <td style={{ padding: '14px 16px', color: '#475569' }}>{m.descricao || '—'}</td>
                <td style={{ padding: '14px 16px', color: '#475569' }}>{m.vencimento ? new Date(m.vencimento + 'T00:00').toLocaleDateString('pt-BR') : '—'}</td>
                <td style={{ padding: '14px 16px', fontWeight: 600 }}>{fmt(m.valor)}</td>
                <td style={{ padding: '14px 16px' }}>
                  {m.pago ? <span style={{ background: '#dcfce7', color: '#166534', padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 600 }}>Pago</span>
                    : <span style={{ background: '#fef3c7', color: '#b45309', padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 600 }}><Clock size={11} style={{ verticalAlign: 'middle' }} /> Pendente</span>}
                </td>
                <td style={{ padding: '14px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <button onClick={() => marcarPago(m)} title={m.pago ? 'Marcar pendente' : 'Marcar pago'} style={{ background: m.pago ? '#f1f5f9' : 'rgba(16,185,129,0.12)', color: m.pago ? '#475569' : '#166534', border: 'none', padding: '7px', borderRadius: '6px', cursor: 'pointer', marginRight: '6px' }}><Check size={15} /></button>
                  <button onClick={() => remover(m)} style={{ background: 'rgba(239,68,68,0.1)', color: '#dc2626', border: 'none', padding: '7px', borderRadius: '6px', cursor: 'pointer' }}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '24px' }}>
          <div style={{ background: '#fff', borderRadius: '16px', width: '100%', maxWidth: '440px', padding: '32px', position: 'relative' }}>
            <button onClick={() => setModal(false)} style={{ position: 'absolute', top: '24px', right: '24px', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={24} /></button>
            <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', color: '#0f172a' }}>Nova cobrança</h2>
            <label style={lbl}>Cliente *</label><input style={inp} value={form.cliente} onChange={e => setForm({ ...form, cliente: e.target.value })} />
            <label style={{ ...lbl, marginTop: '14px' }}>Descrição</label><input style={inp} value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} placeholder="Ex: Mensalidade plano Bradesco" />
            <div style={{ display: 'flex', gap: '14px', marginTop: '14px' }}>
              <div style={{ flex: 1 }}><label style={lbl}>Valor (R$) *</label><input type="number" style={inp} value={form.valor} onChange={e => setForm({ ...form, valor: e.target.value })} /></div>
              <div style={{ flex: 1 }}><label style={lbl}>Vencimento</label><input type="date" style={inp} value={form.vencimento} onChange={e => setForm({ ...form, vencimento: e.target.value })} /></div>
            </div>
            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
              <button onClick={() => setModal(false)} style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', color: '#475569', fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
              <button onClick={salvar} style={{ flex: 2, padding: '12px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>Adicionar</button>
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
