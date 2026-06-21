import React, { useState, useEffect } from 'react';
import { DollarSign, Users, TrendingUp, Target } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import SalesMap from '../components/Dashboard/SalesMap';

const API = 'http://207.58.172.228:3001';
const FUNIL_CORES = ['#3b82f6', '#f59e0b', '#8b5cf6', '#10b981', '#ef4444'];

export default function DashboardView() {
  const [stats, setStats] = useState<any>({ vendasMes: 0, leadsMes: 0, corretoresAtivos: 0, taxaConversao: '0%' });
  const [charts, setCharts] = useState<any>({ vendasPorMes: [], funil: [], ranking: [], conversaoRanking: [] });

  let nome = 'Gestor', isManager = true;
  try { const u = JSON.parse(localStorage.getItem('user') || '{}'); nome = (u.nome || 'Gestor').split(' ')[0]; isManager = u.role === 'admin' || u.role === 'superadmin'; } catch { /* ignore */ }

  useEffect(() => {
    fetch(`${API}/api/dashboard/stats`).then(r => r.ok ? r.json() : null).then(d => d && setStats(d)).catch(() => {});
    fetch(`${API}/api/dashboard/charts`).then(r => r.ok ? r.json() : null).then(d => d && setCharts(d)).catch(() => {});
  }, []);

  const Card = ({ icon, valor, label, cor }: any) => (
    <div className="stat-card" style={{ borderLeft: `4px solid ${cor}` }}>
      <div className="stat-icon" style={{ color: cor }}>{icon}</div>
      <div className="stat-value">{valor}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
  const Painel = ({ titulo, children }: any) => (
    <div className="config-card" style={{ padding: '20px 22px' }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{titulo}</h3>
      {children}
    </div>
  );

  return (
    <div className="tab-content active">
      <div className="welcome-card" style={{ background: 'linear-gradient(135deg, #0B386A 0%, #155eaf 100%)', color: 'white' }}>
        <h2 style={{ color: 'white' }}>Bem-vindo, {nome}! 👋</h2>
        <p style={{ color: 'rgba(255,255,255,0.8)' }}>Aqui está o resumo do desempenho {isManager ? 'da corretora' : 'dos seus negócios'}.</p>
      </div>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <Card icon={<DollarSign className="lucide icon-stat" />} valor={Number(stats.vendasMes || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} label="Vendas" cor="#10b981" />
        <Card icon={<Target className="lucide icon-stat" />} valor={stats.leadsMes} label="Leads" cor="#3b82f6" />
        <Card icon={<Users className="lucide icon-stat" />} valor={stats.corretoresAtivos} label="Corretores Ativos" cor="#f59e0b" />
        <Card icon={<TrendingUp className="lucide icon-stat" />} valor={stats.taxaConversao} label="Conversão" cor="#8b5cf6" />
      </div>

      {/* Gráficos */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px', marginTop: '16px' }}>
        <Painel titulo="Vendas nos últimos 6 meses">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={charts.vendasPorMes} margin={{ left: -10, right: 10, top: 10 }}>
              <defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.4} /><stop offset="100%" stopColor="#0ea5e9" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
              <XAxis dataKey="mes" fontSize={12} stroke="#94a3b8" />
              <YAxis fontSize={12} stroke="#94a3b8" />
              <Tooltip formatter={(v: any) => `R$ ${Number(v).toLocaleString('pt-BR')}`} />
              <Area type="monotone" dataKey="total" stroke="#0ea5e9" strokeWidth={2.5} fill="url(#gv)" />
            </AreaChart>
          </ResponsiveContainer>
        </Painel>

        <Painel titulo="Funil de leads">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={charts.funil} layout="vertical" margin={{ left: 20, right: 10 }}>
              <XAxis type="number" fontSize={12} stroke="#94a3b8" allowDecimals={false} />
              <YAxis type="category" dataKey="etapa" fontSize={12} stroke="#94a3b8" width={80} />
              <Tooltip />
              <Bar dataKey="total" radius={[0, 6, 6, 0]}>
                {(charts.funil || []).map((_: any, i: number) => <Cell key={i} fill={FUNIL_CORES[i % FUNIL_CORES.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Painel>
      </div>

      {isManager && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px' }}>
          {charts.ranking && charts.ranking.length > 0 && (
            <Painel titulo="Ranking de corretores (vendas)">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={charts.ranking} margin={{ left: -10, right: 10, top: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <XAxis dataKey="nome" fontSize={12} stroke="#94a3b8" />
                  <YAxis fontSize={12} stroke="#94a3b8" />
                  <Tooltip formatter={(v: any) => `R$ ${Number(v).toLocaleString('pt-BR')}`} />
                  <Bar dataKey="total" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Painel>
          )}

          {charts.conversaoRanking && charts.conversaoRanking.length > 0 && (
            <Painel titulo="Leads vs Fechamentos (Conversão)">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={charts.conversaoRanking} margin={{ left: -10, right: 10, top: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <XAxis dataKey="nome" fontSize={12} stroke="#94a3b8" />
                  <YAxis fontSize={12} stroke="#94a3b8" />
                  <Tooltip formatter={(v: any, name: string) => [v, name === 'leads' ? 'Leads Recebidos' : 'Vendas Fechadas']} />
                  <Bar dataKey="leads" fill="#cbd5e1" radius={[4, 4, 0, 0]} name="leads" />
                  <Bar dataKey="fechamentos" fill="#10b981" radius={[4, 4, 0, 0]} name="fechamentos" />
                </BarChart>
              </ResponsiveContainer>
            </Painel>
          )}
        </div>
      )}

      <div style={{ marginTop: '16px' }}>
        <SalesMap />
      </div>
    </div>
  );
}
