import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

const _fetch = window.fetch.bind(window)
window.fetch = (input: RequestInfo | URL, init: RequestInit = {}) => {
  const url = typeof input === 'string' ? input : (input instanceof URL ? input.href : (input as Request).url)
  if (url && url.includes('207.58.172.228:3001')) {
    const token = localStorage.getItem('token')
    if (token) {
      init = { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } }
    }
  }
  return _fetch(input as any, init)
}

// Injeta o tema visual do banco de dados
fetch('http://207.58.172.228:3001/config/visual')
  .then(r => r.json())
  .then(data => {
    if (data && data.cor_principal) {
      document.documentElement.style.setProperty('--primary-color', data.cor_principal);
    }
    if (data && data.nome_empresa) {
      document.title = data.nome_empresa;
    }
  }).catch(() => {});


import ProtectedRoute from './components/ProtectedRoute.tsx'
import CookieConsent from './components/CookieConsent.tsx'
import LandingView from './pages/LandingView.tsx'
import Login from './pages/Login.tsx'
import MainLayout from './components/Layout/MainLayout.tsx'
import DashboardView from './pages/DashboardView.tsx'
import CorretoresView from './pages/CorretoresView.tsx'
import VendasView from './pages/VendasView.tsx'
import CotadorView from './pages/CotadorView.tsx'
import ConfiguracoesView from './pages/ConfiguracoesView.tsx'
import PropostaPublicaView from './pages/PropostaPublicaView.tsx'
import KanbanView from './pages/KanbanView.tsx'
import LeadDetailView from './pages/LeadDetailView.tsx'
import CadastroLeadView from './pages/CadastroLeadView.tsx'
import PerfilView from './pages/PerfilView.tsx'
import BillingView from './pages/BillingView.tsx'
import PendentesView from './pages/PendentesView.tsx'
import IndicacoesView from './pages/IndicacoesView.tsx'
import ExtratoView from './pages/ExtratoView.tsx'
import WorkspaceView from './pages/WorkspaceView.tsx'
import SuperadminView from './pages/SuperadminView.tsx'
import RoboIAView from './pages/RoboIAView.tsx'
import NotificacoesView from './pages/NotificacoesView.tsx'
import CadastroPublicoView from './pages/CadastroPublicoView.tsx'
import CatalogoDocumentosView from './pages/CatalogoDocumentosView.tsx'
import MinhaLPView from './pages/MinhaLPView.tsx'
import AssinarView from './pages/AssinarView.tsx'
import ProdutosView from './pages/ProdutosView.tsx'
import WorkspaceAdminView from './pages/WorkspaceAdminView.tsx'
import KanbanCorretorasView from './pages/KanbanCorretorasView.tsx'
import AtendimentosBotView from './pages/AtendimentosBotView.tsx'
import RelatoriosView from './pages/RelatoriosView.tsx'
import ConferenciaView from './pages/ConferenciaView.tsx'
import RespostasRapidasView from './pages/RespostasRapidasView.tsx'
import ClientesView from './pages/ClientesView.tsx'
import CompararPlanosView from './pages/CompararPlanosView.tsx'
import SuporteView from './pages/SuporteView.tsx'
import PesquisasView from './pages/PesquisasView.tsx'
import LandingPessoalView from './pages/LandingPessoalView.tsx'
import LGPDView from './pages/LGPDView.tsx'
import ChatWhatsAppView from './pages/ChatWhatsAppView.tsx'

import './assets/css/tokens.css'
import './assets/css/components.css'
import './assets/css/layout.css'
import './assets/css/sidebar.css'
import './assets/css/pages/admin.css'
import './index.css'

// Destino inicial conforme o papel: corretor vai pro Workspace; gestão pro Resumo
function HomeRedirect() {
  let role = 'corretor'
  try { role = (JSON.parse(localStorage.getItem('user') || '{}').role) || 'corretor' } catch { /* ignore */ }
  const destino = (role === 'admin' || role === 'superadmin') ? 'gestao' : 'workspace'
  return <Navigate to={destino} replace />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename="/seguros">
      <Routes>
        <Route path="/proposta/:id" element={<PropostaPublicaView />} />
        <Route path="/" element={<LandingView />} />
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<CadastroPublicoView />} />
        <Route path="/p/:slug" element={<LandingPessoalView />} />
        
        <Route element={<ProtectedRoute />}>
          <Route path="/painel" element={<MainLayout />}>
            <Route index element={<HomeRedirect />} />
            <Route path="resumo" element={<DashboardView />} />
            <Route path="crm" element={<KanbanView />} />
            <Route path="crm/lead/:id" element={<LeadDetailView />} />
            <Route path="cadastro-venda" element={<CadastroLeadView />} />
            <Route path="perfil" element={<PerfilView />} />
            <Route path="corretores" element={<CorretoresView />} />
            <Route path="vendas" element={<VendasView />} />
            <Route path="cotacoes" element={<CotadorView />} />
            <Route path="configuracoes" element={<ConfiguracoesView />} />
            <Route path="billing" element={<BillingView />} />
            <Route path="pendentes" element={<PendentesView />} />
            <Route path="indicacoes" element={<IndicacoesView />} />
            <Route path="chat" element={<ChatWhatsAppView />} />
            <Route path="extrato" element={<ExtratoView />} />
            <Route path="workspace" element={<WorkspaceView />} />
            <Route path="gestao" element={<SuperadminView />} />
            <Route path="superadmin" element={<Navigate to="/painel/gestao" replace />} />
            <Route path="robo" element={<RoboIAView />} />
            <Route path="notificacoes" element={<NotificacoesView />} />
            <Route path="documentos" element={<CatalogoDocumentosView />} />
            <Route path="minha-lp" element={<MinhaLPView />} />
            <Route path="assinar" element={<AssinarView />} />
            <Route path="produtos" element={<ProdutosView />} />
            <Route path="workspace-empresa" element={<WorkspaceAdminView />} />
            <Route path="funil-corretores" element={<KanbanCorretorasView />} />
            <Route path="atendimentos-bot" element={<AtendimentosBotView />} />
            <Route path="relatorios" element={<RelatoriosView />} />
            <Route path="conferencia" element={<ConferenciaView />} />
            <Route path="respostas-rapidas" element={<RespostasRapidasView />} />
            <Route path="clientes" element={<ClientesView />} />
            <Route path="comparar" element={<CompararPlanosView />} />
            <Route path="suporte" element={<SuporteView />} />
            <Route path="pesquisas" element={<PesquisasView />} />
            <Route path="lgpd" element={<LGPDView />} />
          </Route>
        </Route>
      </Routes>
      <CookieConsent />
    </BrowserRouter>
  </StrictMode>,
)
