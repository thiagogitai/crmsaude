import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, TrendingUp, DollarSign, BarChart3 } from 'lucide-react';

const API = 'http://207.58.172.228:3001';
const BRL = (v: number) => `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

export default function ExtratoView() {
  const [vendas, setVendas] = useState<any[]>([]);
  const [periodo, setPeriodo] = useState(0); // 0 = tudo

  useEffect(() => {
    fetch(`${API}/vendas`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setVendas(d)).catch(() => {});
  }, []);

  const filtradas = useMemo(() => {
    if (!periodo) return vendas;
    const lim = new Date(); lim.setDate(lim.getDate() - periodo);
    return vendas.filter(v => new Date(v.createdAt || Date.now()) >= lim);
  }, [vendas, periodo]);

  const total = filtradas.reduce((s, v) => s + (v.valor || 0), 0);
  const qtd = filtradas.length;
  const ticket = qtd ? total / qtd : 0;

  return (
    <div className="tab-content active" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="view-title"><CreditCard className="lucide icon-lg" style={{ marginRight: '12px' }} />Extrato e Comissões</h1>
          <p className="subtitle" style={{ marginTop: '8px' }}>Vendas fechadas e comissões registradas no sistema.</p>
        </div>
        <select value={periodo} onChange={e => setPeriodo(Number(e.target.value))} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
          <option value={0}>Tudo</option><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option>
        </select>
      </div>

      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '24px' }}>
        {[{ icon: <TrendingUp size={22} color="#10b981" />, v: BRL(total), l: 'Total em vendas', bg: '#f0fdf4', bd: '#bbf7d0' },
          { icon: <BarChart3 size={22} color="#3b82f6" />, v: qtd, l: 'Vendas fechadas', bg: '#eff6ff', bd: '#bfdbfe' },
          { icon: <DollarSign size={22} color="#f59e0b" />, v: BRL(ticket), l: 'Ticket médio', bg: '#fffbeb', bd: '#fde68a' }].map((s, i) => (
          <div key={i} style={{ flex: 1, minWidth: 200, background: s.bg, border: `1px solid ${s.bd}`, borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            {s.icon}<div><div style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{s.v}</div><div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{s.l}</div></div>
          </div>
        ))}
      </div>

      <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '18px 24px', borderBottom: '1px solid #e2e8f0' }}><h3 style={{ margin: 0, fontSize: '16px' }}>Lançamentos (vendas)</h3></div>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              {['Data', 'Descrição', 'Corretor', 'Valor', 'Status'].map(h => <th key={h} style={{ padding: '14px 24px', fontSize: '13px', color: '#64748b' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtradas.map(v => (
              <tr key={v.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '14px 24px', color: '#64748b' }}>{new Date(v.createdAt || Date.now()).toLocaleDateString('pt-BR')}</td>
                <td style={{ padding: '14px 24px', fontWeight: 600, color: '#334155' }}>{v.titulo}</td>
                <td style={{ padding: '14px 24px', color: '#64748b' }}>{v.corretor?.nome || '—'}</td>
                <td style={{ padding: '14px 24px', fontWeight: 700, color: '#10b981' }}>{BRL(v.valor)}</td>
                <td style={{ padding: '14px 24px' }}><span style={{ color: '#166534', background: '#dcfce7', fontSize: '12px', fontWeight: 600, padding: '3px 10px', borderRadius: 12 }}>Fechada</span></td>
              </tr>
            ))}
            {filtradas.length === 0 && <tr><td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>Nenhuma venda registrada no período.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
