import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calculator, Columns, MessageCircle, Layers, TrendingUp, Users, ArrowRight } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function WorkspaceView() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);

  let nome = 'Corretor', usuario: any = {};
  try { usuario = JSON.parse(localStorage.getItem('user') || '{}'); nome = (usuario.nome || 'Corretor').split(' ')[0]; } catch { /* ignore */ }
  const emTeste = usuario.status === 'trial';
  const diasTrial = usuario.dias_trial;

  useEffect(() => {
    fetch(`${API}/api/dashboard/stats`).then(r => r.ok ? r.json() : null).then(setStats).catch(() => {});
  }, []);

  const Card = ({ icon, titulo, desc, cor, rota }: any) => (
    <div onClick={() => navigate(rota)} style={{ cursor: 'pointer', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px', transition: 'all .15s', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 12px 20px -8px rgba(0,0,0,0.15)'; }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.03)'; }}>
      <div style={{ width: 52, height: 52, borderRadius: '14px', background: cor + '1a', color: cor, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</div>
      <div>
        <h3 style={{ margin: '0 0 4px 0', fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>{titulo}</h3>
        <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>{desc}</p>
      </div>
      <span style={{ marginTop: 'auto', color: cor, fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>Abrir <ArrowRight size={15} /></span>
    </div>
  );

  const Mini = ({ icon, valor, label }: any) => (
    <div style={{ flex: 1, minWidth: 180, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
      <div style={{ color: 'var(--primary-color)' }}>{icon}</div>
      <div>
        <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{valor}</div>
        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{label}</div>
      </div>
    </div>
  );

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><Layers className="lucide icon-lg" style={{ marginRight: '12px' }} />Olá, {nome} 👋</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Seu espaço de trabalho — cote, acompanhe seus leads e fale com seus clientes.</p>
      </div>

      {/* Aviso de teste (trial) */}
      {emTeste && (
        <div style={{ background: 'linear-gradient(120deg, #1d4ed8, #3b82f6)', color: '#fff', borderRadius: '14px', padding: '18px 22px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '16px' }}>⏳ Você está no período de teste</div>
            <div style={{ fontSize: '13px', opacity: 0.92, marginTop: '4px' }}>
              {diasTrial != null ? `Restam ${diasTrial} dia(s) de teste grátis.` : 'Aproveite o teste grátis.'} Assine um plano para não perder o acesso.
            </div>
          </div>
          <button onClick={() => navigate('/painel/assinar')} style={{ background: '#fff', color: '#1d4ed8', border: 'none', borderRadius: '10px', padding: '10px 18px', fontWeight: 700, cursor: 'pointer' }}>Assinar agora</button>
        </div>
      )}

      {/* Resumo rápido */}
      <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <Mini icon={<Users size={26} />} valor={stats ? stats.leadsMes : '—'} label="Meus leads" />
        <Mini icon={<TrendingUp size={26} />} valor={stats ? stats.taxaConversao : '—'} label="Conversão" />
        <Mini icon={<Calculator size={26} />} valor={stats ? `R$ ${Number(stats.vendasMes || 0).toLocaleString('pt-BR')}` : '—'} label="Minhas vendas" />
      </div>

      {/* Atalhos principais */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
        <Card icon={<Calculator size={26} />} titulo="Cotar plano" desc="Monte uma cotação e gere a proposta para o cliente." cor="#0ea5e9" rota="/painel/cotacoes" />
        <Card icon={<Columns size={26} />} titulo="Meus Leads" desc="Acompanhe o funil dos seus clientes no Kanban." cor="#8b5cf6" rota="/painel/crm" />
        <Card icon={<MessageCircle size={26} />} titulo="WhatsApp" desc="Converse com seus clientes e conecte seu número." cor="#10b981" rota="/painel/chat" />
      </div>
    </div>
  );
}
