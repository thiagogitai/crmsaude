import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, Trophy, Settings, CreditCard, BarChart3, Package, Calculator, Users, Gauge, LifeBuoy, LogOut, ChevronLeft, Menu, Stethoscope, Columns, MessageCircle, Crown, Globe, Bot, MessageSquare, GitCompare, UserCheck } from 'lucide-react';

export default function Sidebar() {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Papel do usuário logado (para esconder telas de gestão do corretor)
  let role = 'corretor';
  try { role = (JSON.parse(localStorage.getItem('user') || '{}').role) || 'corretor'; } catch { /* ignore */ }
  const isManager = role === 'admin' || role === 'superadmin';

  const [ocultarProdutos, setOcultarProdutos] = useState(false);

  useEffect(() => {
    fetch('http://207.58.172.228:3001/config/visual', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
      .then(r => r.json())
      .then(d => { if (d && d.ocultar_produtos) setOcultarProdutos(true); })
      .catch(() => {});
  }, []);

  const handleMouseEnter = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsCollapsed(false);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setIsCollapsed(true);
    }, 2000);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  // Limpa o timeout se o componente for desmontado
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <>
      <aside 
        className={`crm-sidebar ${isCollapsed ? 'collapsed' : ''}`} 
        id="crmSidebar"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="sb-brand" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'flex-start', gap: '6px', paddingBottom: '16px', paddingLeft: isCollapsed ? '0' : '20px' }}>
          <div className="sb-brand-logo" id="headerLogoArea" style={{ width: isCollapsed ? '100%' : 'auto', display: 'flex', justifyContent: 'center' }}>
            <Stethoscope size={36} color="#fff" strokeWidth={2.5} />
          </div>
          <div className="sb-brand-text" id="crmTitle" style={{ fontSize: '22px', display: isCollapsed ? 'none' : 'block' }}>
            <span style={{ fontWeight: 800, color: '#fff' }}>CRM</span><span style={{ fontWeight: 400, color: '#fff' }}>Saúde</span>
          </div>
        </div>
        
        <nav className="sb-nav" style={{ marginTop: '16px' }}>
          {!isManager ? (
            /* ===== MENU DO CORRETOR (enxuto) ===== */
            <div className="sb-nav-group">
              <div className="sb-nav-group-label" style={{ display: isCollapsed ? 'none' : 'block' }}>Meu painel</div>
              <a onClick={() => navigate('/painel/workspace')} className="sb-link" style={{ cursor: 'pointer' }} title="Meu Trabalho"><LayoutDashboard className="lucide" /><span className="sb-link-label">Meu Trabalho</span></a>
              {!ocultarProdutos && (
                <>
                  <a onClick={() => navigate('/painel/cotacoes')} className="sb-link" style={{ cursor: 'pointer' }} title="Cotador"><Calculator className="lucide" /><span className="sb-link-label">Cotador</span></a>
                  <a onClick={() => navigate('/painel/produtos')} className="sb-link" style={{ cursor: 'pointer' }} title="Produtos"><Package className="lucide" /><span className="sb-link-label">Produtos</span></a>
                  <a onClick={() => navigate('/painel/comparar')} className="sb-link" style={{ cursor: 'pointer' }} title="Comparar Planos"><GitCompare className="lucide" /><span className="sb-link-label">Comparar</span></a>
                </>
              )}
              <a onClick={() => navigate('/painel/crm')} className="sb-link" style={{ cursor: 'pointer' }} title="Meus Leads"><Columns className="lucide" /><span className="sb-link-label">Meus Leads</span></a>
              <a onClick={() => navigate('/painel/chat')} className="sb-link" style={{ cursor: 'pointer', color: '#10b981' }} title="WhatsApp"><MessageCircle className="lucide" /><span className="sb-link-label">WhatsApp</span></a>
              <a onClick={() => navigate('/painel/minha-lp')} className="sb-link" style={{ cursor: 'pointer' }} title="Minha Página"><Globe className="lucide" /><span className="sb-link-label">Minha Página</span></a>
              <a onClick={() => navigate('/painel/suporte')} className="sb-link" style={{ cursor: 'pointer' }} title="Suporte"><LifeBuoy className="lucide" /><span className="sb-link-label">Suporte</span></a>
            </div>
          ) : (
            /* ===== MENU DE GESTÃO (admin / superadmin) ===== */
            <>
              <div className="sb-nav-group">
                <div className="sb-nav-group-label" style={{ display: isCollapsed ? 'none' : 'block' }}>Principal</div>
                <a onClick={() => navigate('/painel/gestao')} className="sb-link" style={{ cursor: 'pointer', color: role === 'superadmin' ? '#f59e0b' : 'var(--primary-color)' }} title="Painel"><Crown className="lucide" /><span className="sb-link-label">Painel</span></a>
                <a onClick={() => navigate('/painel/resumo')} className="sb-link" style={{ cursor: 'pointer' }} title="Resumo"><LayoutDashboard className="lucide" /><span className="sb-link-label">Resumo</span></a>
                <a onClick={() => navigate('/painel/chat')} className="sb-link" style={{ cursor: 'pointer', color: '#10b981' }} title="Chat WhatsApp"><MessageCircle className="lucide" /><span className="sb-link-label">Chat WhatsApp</span></a>
                <a onClick={() => navigate('/painel/atendimentos-bot')} className="sb-link" style={{ cursor: 'pointer' }} title="Atendimentos do Robô"><Bot className="lucide" /><span className="sb-link-label">Atendimentos (Bot)</span></a>
                <a onClick={() => navigate('/painel/crm')} className="sb-link" style={{ cursor: 'pointer' }} title="CRM / Leads"><Columns className="lucide" /><span className="sb-link-label">CRM / Leads</span></a>
                <a onClick={() => navigate('/painel/clientes')} className="sb-link" style={{ cursor: 'pointer' }} title="Clientes"><UserCheck className="lucide" /><span className="sb-link-label">Clientes</span></a>
                <a onClick={() => navigate('/painel/cotacoes')} className="sb-link" style={{ cursor: 'pointer' }} title="Cotador"><Calculator className="lucide" /><span className="sb-link-label">Cotador</span></a>
                <a onClick={() => navigate('/painel/produtos')} className="sb-link" style={{ cursor: 'pointer' }} title="Produtos"><Package className="lucide" /><span className="sb-link-label">Produtos</span></a>
                <a onClick={() => navigate('/painel/comparar')} className="sb-link" style={{ cursor: 'pointer' }} title="Comparar Planos"><GitCompare className="lucide" /><span className="sb-link-label">Comparar</span></a>
                <a onClick={() => navigate('/painel/vendas')} className="sb-link" style={{ cursor: 'pointer' }} title="Vendas"><Trophy className="lucide" /><span className="sb-link-label">Vendas</span></a>
                <a onClick={() => navigate('/painel/relatorios')} className="sb-link" style={{ cursor: 'pointer' }} title="Relatórios"><BarChart3 className="lucide" /><span className="sb-link-label">Relatórios</span></a>
              </div>

              <div className="sb-nav-group">
                <div className="sb-nav-group-label" style={{ display: isCollapsed ? 'none' : 'block' }}>Equipe</div>
                <a onClick={() => navigate('/painel/corretores')} className="sb-link" style={{ cursor: 'pointer' }} title="Corretores"><Users className="lucide" /><span className="sb-link-label">Corretores</span></a>
                <a onClick={() => navigate('/painel/indicacoes')} className="sb-link" style={{ cursor: 'pointer' }} title="Indicações"><BarChart3 className="lucide" /><span className="sb-link-label">Indicações</span></a>
                <a onClick={() => navigate('/painel/minha-lp')} className="sb-link" style={{ cursor: 'pointer' }} title="Minha Página"><Globe className="lucide" /><span className="sb-link-label">Minha Página</span></a>
              </div>

              <div className="sb-nav-group">
                <div className="sb-nav-group-label" style={{ display: isCollapsed ? 'none' : 'block' }}>Financeiro</div>
                <a onClick={() => navigate('/painel/extrato')} className="sb-link" style={{ cursor: 'pointer' }} title="Extrato"><CreditCard className="lucide" /><span className="sb-link-label">Extrato</span></a>
                <a onClick={() => navigate('/painel/billing')} className="sb-link" style={{ cursor: 'pointer' }} title="Mensalidades / Planos"><CreditCard className="lucide" /><span className="sb-link-label">Mensalidades</span></a>
              </div>

              <div className="sb-nav-group">
                <div className="sb-nav-group-label" style={{ display: isCollapsed ? 'none' : 'block' }}>Administração</div>
                <a onClick={() => navigate('/painel/workspace-empresa')} className="sb-link" style={{ cursor: 'pointer' }} title="Workspace"><Package className="lucide" /><span className="sb-link-label">Workspace</span></a>
                <a onClick={() => navigate('/painel/respostas-rapidas')} className="sb-link" style={{ cursor: 'pointer' }} title="Respostas Rápidas"><MessageSquare className="lucide" /><span className="sb-link-label">Respostas Rápidas</span></a>
                <a onClick={() => navigate('/painel/pesquisas')} className="sb-link" style={{ cursor: 'pointer' }} title="Pesquisas de Satisfação"><Crown className="lucide" /><span className="sb-link-label">Satisfação</span></a>
                <a onClick={() => navigate('/painel/suporte')} className="sb-link" style={{ cursor: 'pointer' }} title="Suporte"><LifeBuoy className="lucide" /><span className="sb-link-label">Suporte</span></a>
                <a onClick={() => navigate('/painel/configuracoes')} className="sb-link" style={{ cursor: 'pointer' }} title="Configurações"><Settings className="lucide" /><span className="sb-link-label">Configurações</span></a>
                <a onClick={() => navigate('/painel/lgpd')} className="sb-link" style={{ cursor: 'pointer' }} title="LGPD"><Gauge className="lucide" /><span className="sb-link-label">LGPD</span></a>
              </div>
            </>
          )}
        </nav>
        
        <div className="sb-footer">
          <a onClick={handleLogout} className="sb-link" style={{ cursor: 'pointer' }} title="Sair"><LogOut className="lucide" /><span className="sb-link-label">Sair</span></a>
        </div>
      </aside>
      <button className="sb-hamburger" id="sbHamburger"><Menu className="lucide" /></button>
      <div className="sb-mobile-backdrop" id="sbBackdrop"></div>
    </>
  );
}
