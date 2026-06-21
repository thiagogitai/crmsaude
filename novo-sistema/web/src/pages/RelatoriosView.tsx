import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, Users, TrendingUp, Target, DollarSign, RefreshCw } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';

const API = 'http://207.58.172.228:3001';
const ETAPAS = [
  { id: 'novo', nome: 'Novos', cor: '#0ea5e9' },
  { id: 'negociacao', nome: 'Negociação', cor: '#f59e0b' },
  { id: 'documentos', nome: 'Documentos', cor: '#8b5cf6' },
  { id: 'ganho', nome: 'Fechados', cor: '#22c55e' },
  { id: 'perdido', nome: 'Perdidos', cor: '#ef4444' },
];
const nomeEtapa = (id: string) => (ETAPAS.find(e => e.id === id)?.nome || id);
const BRL = (v: number) => `R$ ${Number(v || 0).toLocaleString('pt-BR')}`;

export default function RelatoriosView() {
  const [leads, setLeads] = useState<any[]>([]);
  const [corretores, setCorretores] = useState<any[]>([]);
  const [vendas, setVendas] = useState<any[]>([]);
  const [periodo, setPeriodo] = useState(30);
  const [corretorId, setCorretorId] = useState('');
  const [disp, setDisp] = useState<any[]>([]);

  const carregar = () => {
    fetch(`${API}/leads`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setLeads(d)).catch(() => {});
    fetch(`${API}/corretores`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setCorretores(d)).catch(() => {});
    fetch(`${API}/vendas`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setVendas(d)).catch(() => {});
    fetch(`${API}/relatorios/disponibilidade?dias=${periodo}`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setDisp(d)).catch(() => {});
  };
  useEffect(() => { carregar(); }, [periodo]);
  const hm = (min: number | null) => min == null ? '—' : (min < 60 ? `${Math.round(min)}min` : `${Math.floor(min / 60)}h ${Math.round(min % 60)}m`);

  const corretorNome = (id: string) => corretores.find(c => c.id === id)?.nome || '—';
  const limite = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - periodo); return d; }, [periodo]);

  const filtrados = useMemo(() => leads.filter(l => {
    const dt = l.createdAt ? new Date(l.createdAt) : null;
    if (dt && dt < limite) return false;
    if (corretorId && l.corretor_id !== corretorId) return false;
    return true;
  }), [leads, limite, corretorId]);

  const total = filtrados.length;
  const novos = filtrados.filter(l => l.etapa === 'novo').length;
  const fechados = filtrados.filter(l => l.etapa === 'ganho').length;
  const conversao = total ? ((fechados / total) * 100).toFixed(1) : '0';
  const valorPotencial = filtrados.reduce((s, l) => s + (l.valor_estimado || 0), 0);
  const valorFechado = filtrados.filter(l => l.etapa === 'ganho').reduce((s, l) => s + (l.valor_estimado || 0), 0);

  const porEtapa = ETAPAS.map(e => ({ nome: e.nome, valor: filtrados.filter(l => l.etapa === e.id).length, cor: e.cor }));
  const porDia = useMemo(() => {
    const m: Record<string, number> = {};
    filtrados.forEach(l => { if (l.createdAt) { const d = new Date(l.createdAt).toLocaleDateString('pt-BR'); m[d] = (m[d] || 0) + 1; } });
    return Object.entries(m).slice(-30).map(([dia, qtd]) => ({ dia, qtd }));
  }, [filtrados]);
  const topCorretores = useMemo(() => {
    const m: Record<string, number> = {};
    filtrados.forEach(l => { const n = corretorNome(l.corretor_id); m[n] = (m[n] || 0) + 1; });
    return Object.entries(m).map(([nome, qtd]) => ({ nome, qtd })).sort((a, b) => b.qtd - a.qtd).slice(0, 8);
  }, [filtrados, corretores]);

  // tabela por corretor
  const equipe = useMemo(() => corretores.map(c => {
    const ls = filtrados.filter(l => l.corretor_id === c.id);
    const vd = vendas.filter((v: any) => v.corretorId === c.id);
    const statusLabel = c.status === 'ativo' ? 'Recebendo' : c.status === 'inativo' || c.status === 'suspenso' ? 'Inativo' : c.status === 'trial' ? 'Trial' : c.status;
    return { id: c.id, nome: c.nome, tipo: c.role === 'admin' ? 'corretora' : (c.tipo || 'corretor'), leads: ls.length, vendas: vd.length, status: statusLabel };
  }).sort((a, b) => b.leads - a.leads), [corretores, filtrados, vendas]);

  const exportarCSV = () => {
    const head = ['Nome', 'WhatsApp', 'Email', 'Etapa', 'Valor estimado', 'Corretor', 'Data'];
    const linhas = filtrados.map(l => [l.nome || '', l.whatsapp || '', l.email || '', nomeEtapa(l.etapa), l.valor_estimado || 0, corretorNome(l.corretor_id), l.createdAt ? new Date(l.createdAt).toLocaleDateString('pt-BR') : '']);
    const csv = [head, ...linhas].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `relatorio-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };

  const Kpi = ({ label, valor, cor = '#0ea5e9', icon }: any) => (
    <div style={{ position: 'relative', background: '#fff', border: '1px solid #eef2f7', borderRadius: '16px', padding: '18px 18px 18px 20px', minWidth: 150, boxShadow: '0 1px 3px rgba(15,23,42,0.04)', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: cor }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', lineHeight: 1.05 }}>{valor}</div>
          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', fontWeight: 500 }}>{label}</div>
        </div>
        {icon && <div style={{ width: 38, height: 38, borderRadius: '10px', background: cor + '15', color: cor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</div>}
      </div>
    </div>
  );
  const Card = ({ titulo, children, full }: any) => (
    <div style={{ gridColumn: full ? '1 / -1' : undefined, background: '#fff', border: '1px solid #eef2f7', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(15,23,42,0.04)' }}>
      <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{titulo}</h3>
      {children}
    </div>
  );
  const inp: React.CSSProperties = { padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' };

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h1 className="view-title"><BarChart3 className="lucide icon-lg" style={{ marginRight: '12px' }} />Relatórios</h1>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {[7, 30, 90].map(p => (
            <button key={p} onClick={() => setPeriodo(p)} style={{ padding: '8px 14px', borderRadius: '8px', border: periodo === p ? '1px solid var(--primary-color)' : '1px solid #cbd5e1', background: periodo === p ? 'var(--primary-color)' : '#fff', color: periodo === p ? '#fff' : '#475569', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}>Últimos {p} dias</button>
          ))}
          <select value={corretorId} onChange={e => setCorretorId(e.target.value)} style={inp}>
            <option value="">Todos os corretores</option>
            {corretores.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <button onClick={carregar} style={{ ...inp, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#f8fafc' }}><RefreshCw size={14} /> Atualizar</button>
          <button onClick={exportarCSV} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'var(--primary-color)', color: '#fff', fontWeight: 700, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Download size={15} /> Exportar ({filtrados.length})</button>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        <Kpi label="Total de Leads" valor={total} cor="#6366f1" icon={<Users size={18} />} />
        <Kpi label="Novos" valor={novos} cor="#0ea5e9" icon={<TrendingUp size={18} />} />
        <Kpi label="Fechados" valor={fechados} cor="#22c55e" icon={<Target size={18} />} />
        <Kpi label="Conversão" valor={`${conversao}%`} cor="#8b5cf6" icon={<BarChart3 size={18} />} />
        <Kpi label="Valor Potencial" valor={BRL(valorPotencial)} cor="#f59e0b" icon={<DollarSign size={18} />} />
        <Kpi label="Valor Fechado" valor={BRL(valorFechado)} cor="#16a34a" icon={<DollarSign size={18} />} />
      </div>

      {/* Tabela por corretor */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', marginBottom: '22px' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>Disponibilidade e atendimento</h3>
        <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#94a3b8' }}>Tempo disponível, pausa e produtividade por corretor no período. Meta de SLA: 1ª resposta em 60 min.</p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead><tr style={{ background: '#f8fafc', textAlign: 'left', color: '#64748b' }}>
              {['Corretor', 'Tipo', 'Disponível', 'Pausado', 'Leads', 'Leads/h', 'Média 1º contato', '% SLA', 'Vendas', 'Status'].map(h => <th key={h} style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {disp.map(c => (
                <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>{c.nome}</td>
                  <td style={{ padding: '10px 12px', textTransform: 'capitalize', color: '#64748b' }}>{c.tipo}</td>
                  <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>{hm(c.disponivel_min)}</td>
                  <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', color: '#92400e' }}>{hm(c.pausado_min)}</td>
                  <td style={{ padding: '10px 12px', fontWeight: 700 }}>{c.leads}</td>
                  <td style={{ padding: '10px 12px' }}>{(c.leads_h ?? 0).toLocaleString('pt-BR')}</td>
                  <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>{hm(c.media_resp_min)}</td>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: (c.sla_pct ?? 0) >= 80 ? '#16a34a' : '#d97706' }}>{c.sla_pct == null ? '—' : c.sla_pct + '%'}</td>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: '#16a34a' }}>{c.vendas}</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '12px', background: c.status === 'Recebendo' ? '#dcfce7' : c.status === 'Inativo' ? '#fee2e2' : '#fef3c7', color: c.status === 'Recebendo' ? '#166534' : c.status === 'Inativo' ? '#b91c1c' : '#92400e' }}>{c.status}</span></td>
                </tr>
              ))}
              {disp.length === 0 && <tr><td colSpan={10} style={{ padding: '20px', textAlign: 'center', color: '#94a3b8' }}>Sem dados de atendimento ainda. Os corretores precisam bater ponto (Disponível/Pausa).</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Gráficos */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <Card titulo="Funil de Vendas">
          <ResponsiveContainer width="100%" height={240}><BarChart data={porEtapa}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="nome" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="valor" radius={[6, 6, 0, 0]}>{porEtapa.map((e, i) => <Cell key={i} fill={e.cor} />)}</Bar></BarChart></ResponsiveContainer>
        </Card>
        <Card titulo="Leads por Período">
          <ResponsiveContainer width="100%" height={240}><LineChart data={porDia}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="dia" fontSize={11} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Line type="monotone" dataKey="qtd" stroke="#0ea5e9" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>
        </Card>
        <Card titulo="Distribuição por etapa">
          <ResponsiveContainer width="100%" height={240}><PieChart><Pie data={porEtapa.filter(e => e.valor > 0)} dataKey="valor" nameKey="nome" cx="50%" cy="50%" outerRadius={80} label>{porEtapa.map((e, i) => <Cell key={i} fill={e.cor} />)}</Pie><Legend /><Tooltip /></PieChart></ResponsiveContainer>
        </Card>
        <Card titulo="Top Corretores">
          <ResponsiveContainer width="100%" height={240}><BarChart data={topCorretores} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis type="category" dataKey="nome" width={110} fontSize={11} /><Tooltip /><Bar dataKey="qtd" fill="#6366f1" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
