import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Users, ShieldCheck, TrendingUp, CreditCard, Settings, Database, Bot, BarChart3, FileText, Bell, ArrowRight, UserPlus, Activity } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function SuperadminView() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [corretores, setCorretores] = useState<any[]>([]);

  let nome = 'Gestor', role = 'admin';
  try { const u = JSON.parse(localStorage.getItem('user') || '{}'); nome = (u.nome || 'Gestor').split(' ')[0]; role = u.role || 'admin'; } catch { /* ignore */ }
  const isSuper = role === 'superadmin';

  useEffect(() => {
    fetch(`${API}/api/dashboard/stats`).then(r => r.ok ? r.json() : null).then(setStats).catch(() => {});
    fetch(`${API}/corretores`).then(r => r.ok ? r.json() : []).then(setCorretores).catch(() => {});
  }, []);

  const nAdmins = corretores.filter((c: any) => c.role === 'admin').length;
  const nCorretores = corretores.filter((c: any) => c.role === 'corretor').length;
  const nPendentes = corretores.filter((c: any) => c.status === 'pendente').length;
  const nAtivos = corretores.filter((c: any) => (c.status || 'ativo') === 'ativo').length;

  const Kpi = ({ icon, valor, label, cor }: any) => (
    <div style={{ flex: 1, minWidth: 160, background: '#fff', border: '1px solid #eef2f7', borderRadius: '16px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '14px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
      <div style={{ width: 46, height: 46, borderRadius: '12px', background: cor + '14', color: cor, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</div>
      <div>
        <div style={{ fontSize: '23px', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{valor}</div>
        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{label}</div>
      </div>
    </div>
  );

  const Mod = ({ icon, titulo, desc, cor, rota, badge }: any) => (
    <div onClick={() => navigate(rota)} style={{ cursor: 'pointer', background: '#fff', border: '1px solid #eef2f7', borderRadius: '18px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px', position: 'relative', transition: 'all .18s ease', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 16px 28px -12px rgba(0,0,0,0.22)'; e.currentTarget.style.borderColor = cor + '55'; }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)'; e.currentTarget.style.borderColor = '#eef2f7'; }}>
      {badge > 0 && <span style={{ position: 'absolute', top: 18, right: 18, background: '#ef4444', color: '#fff', fontSize: '11px', fontWeight: 700, borderRadius: '20px', padding: '2px 9px', boxShadow: '0 2px 6px rgba(239,68,68,0.4)' }}>{badge}</span>}
      <div style={{ width: 48, height: 48, borderRadius: '14px', background: `linear-gradient(135deg, ${cor}, ${cor}cc)`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 6px 14px -4px ${cor}88` }}>{icon}</div>
      <h3 style={{ margin: '6px 0 0 0', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{titulo}</h3>
      <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: 1.4 }}>{desc}</p>
      <span style={{ marginTop: 'auto', color: cor, fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', paddingTop: '8px' }}>Acessar <ArrowRight size={15} /></span>
    </div>
  );

  const Secao = ({ titulo }: { titulo: string }) => (
    <h2 style={{ fontSize: '13px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.5px', margin: '32px 0 14px 0' }}>{titulo}</h2>
  );

  const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '18px' };

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      {/* HERO */}
      <div style={{ borderRadius: '22px', padding: '32px 36px', marginBottom: '28px', position: 'relative', overflow: 'hidden', color: '#fff',
        backgroundImage: `linear-gradient(110deg, ${isSuper ? 'rgba(30,27,75,0.94) 0%, rgba(67,56,202,0.82) 50%, rgba(124,58,237,0.55) 100%' : 'rgba(12,74,110,0.94) 0%, rgba(3,105,161,0.82) 50%, rgba(14,165,233,0.55) 100%'}), url('/seguros/assets/images/gestao-equipe-hero.webp')`,
        backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div style={{ position: 'absolute', right: -30, top: -30, opacity: 0.1 }}>
          {isSuper ? <Crown size={200} /> : <ShieldCheck size={200} />}
        </div>
        <div style={{ position: 'relative' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.18)', padding: '5px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 700, marginBottom: '14px' }}>
            {isSuper ? <Crown size={14} /> : <ShieldCheck size={14} />} {isSuper ? 'SUPERADMIN' : 'ADMINISTRADOR'}
          </span>
          <h1 style={{ margin: 0, fontSize: '30px', fontWeight: 800 }}>Olá, {nome} 👋</h1>
          <p style={{ margin: '8px 0 0 0', fontSize: '15px', opacity: 0.9, maxWidth: 560 }}>
            {isSuper ? 'Controle total da plataforma — equipes, financeiro, integrações e IA.' : 'Gerencie sua equipe, acompanhe resultados e mantenha tudo em dia.'}
          </p>
          {nPendentes > 0 && (
            <div onClick={() => navigate('/painel/corretores')} style={{ cursor: 'pointer', marginTop: '18px', display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.16)', padding: '8px 14px', borderRadius: '12px', fontSize: '13px', fontWeight: 600 }}>
              <Bell size={15} /> {nPendentes} cadastro(s) aguardando aprovação <ArrowRight size={14} />
            </div>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        {isSuper && <Kpi icon={<Users size={22} />} valor={nAdmins} label="Admins" cor="#6366f1" />}
        <Kpi icon={<ShieldCheck size={22} />} valor={nCorretores} label="Corretores" cor="#0ea5e9" />
        <Kpi icon={<Activity size={22} />} valor={nAtivos} label="Usuários ativos" cor="#10b981" />
        <Kpi icon={<TrendingUp size={22} />} valor={stats ? `R$ ${Number(stats.vendasMes || 0).toLocaleString('pt-BR')}` : '—'} label="Vendas (total)" cor="#f59e0b" />
        <Kpi icon={<BarChart3 size={22} />} valor={stats ? stats.taxaConversao : '—'} label="Conversão" cor="#ec4899" />
      </div>

      {/* GESTÃO (todos os gestores) */}
      <Secao titulo="Gestão" />
      <div style={grid}>
        <Mod icon={<Users size={24} />} titulo="Usuários & Equipes" desc="Corretores, admins, papéis e aprovações." cor="#6366f1" rota="/painel/corretores" badge={nPendentes} />
        <Mod icon={<TrendingUp size={24} />} titulo="Funil de Vendas" desc="Funil dos corretores e corretoras cadastrados (prospect → ativo)." cor="#14b8a6" rota="/painel/funil-corretores" />
        <Mod icon={<BarChart3 size={24} />} titulo="Relatórios (BI)" desc="Vendas, conversão e desempenho da equipe." cor="#0ea5e9" rota="/painel/resumo" />
        <Mod icon={<Bell size={24} />} titulo="Notificações" desc="Envie avisos para os corretores." cor="#f59e0b" rota="/painel/notificacoes" />
        <Mod icon={<FileText size={24} />} titulo="Catálogo de Documentos" desc="Tipos exigidos dos clientes (pendências)." cor="#475569" rota="/painel/documentos" />
      </div>

      {/* PLATAFORMA (apenas superadmin) */}
      {isSuper && (
        <>
          <Secao titulo="Plataforma (exclusivo superadmin)" />
          <div style={grid}>
            <Mod icon={<CreditCard size={24} />} titulo="Financeiro & Mensalidades" desc="Planos de assinatura, pagamentos e vencimentos." cor="#10b981" rota="/painel/billing" />
            <Mod icon={<Database size={24} />} titulo="Conferência & Importação" desc="Status do catálogo + importar tabelas/preços (CSV/JSON)." cor="#8b5cf6" rota="/painel/conferencia" />
            <Mod icon={<Bot size={24} />} titulo="Robô & IA" desc="Treinar o robô com prompt + LLM (Claude/OpenAI)." cor="#ec4899" rota="/painel/robo" />
            <Mod icon={<Settings size={24} />} titulo="Integrações" desc="WhatsApp, SMTP e botão flutuante." cor="#64748b" rota="/painel/configuracoes" />
          </div>
        </>
      )}
    </div>
  );
}
