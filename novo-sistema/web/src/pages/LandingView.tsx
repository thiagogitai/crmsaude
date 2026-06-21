import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Stethoscope, Activity, Heart, ShieldPlus, ChevronRight, Phone, 
  Mail, Clock, CheckCircle2, Users, TrendingUp, MessageSquare, 
  Layers, MapPin
} from 'lucide-react';
import './LandingView.css';

export default function LandingView() {
  const navigate = useNavigate();
  const [planos, setPlanos] = React.useState<any[]>([]);
  React.useEffect(() => {
    fetch('http://207.58.172.228:3001/planos-publicos').then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setPlanos(d)).catch(() => {});
  }, []);
  const recursosDe = (p: any): string[] => {
    if (!p.recursos) return [];
    try { const j = JSON.parse(p.recursos); if (Array.isArray(j)) return j; } catch {}
    return String(p.recursos).split(/\n|;/).map((s: string) => s.trim()).filter(Boolean);
  };

  // Injeta o widget do robô (substitui o botão de WhatsApp)
  useEffect(() => {
    if (document.getElementById('crm-robo-widget')) return;
    const s = document.createElement('script');
    s.id = 'crm-robo-widget';
    s.src = '/seguros/widget.js';
    s.async = true;
    document.body.appendChild(s);
    return () => {
      document.getElementById('crm-robo-widget')?.remove();
      document.getElementById('crm-widget-container')?.remove?.();
    };
  }, []);

  return (
    <div className="landing-root">
      {/* Top Bar */}
      <div className="landing-topbar">
        <div className="landing-container topbar-inner">
          <div className="topbar-left">
            <span><Clock size={14}/> Seg - Sex: 08:00 - 18:00</span>
            <span><MapPin size={14}/> São Paulo, SP - Brasil</span>
          </div>
          <div className="topbar-right">
            <a href="mailto:contato@crmsaude.com"><Mail size={14}/> contato@crmsaude.com</a>
            <a href="tel:08001234567"><Phone size={14}/> 0800 123 4567</a>
          </div>
        </div>
      </div>

      {/* Navbar */}
      <header className="landing-header">
        <div className="landing-container header-inner">
          <div className="landing-logo">
            <Stethoscope size={40} color="#0B386A" strokeWidth={2.5} />
            <span>CRM Saúde</span>
          </div>
          <nav className="landing-nav">
            <a href="#home">Início</a>
            <a href="#sobre">Quem Somos</a>
            <a href="#recursos">Recursos</a>
            <a href="#planos">Planos</a>
            <a href="#contato">Contato</a>
          </nav>
          <div className="landing-header-actions">
            <button className="landing-btn-outline" onClick={() => navigate('/login')}>
              Área do Cliente
            </button>
            <button className="landing-btn-primary" onClick={() => navigate('/login')}>
              Acessar Sistema
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="landing-hero" id="home">
        <div className="landing-container hero-inner">
          <div className="hero-content">
            <h4 className="hero-subtitle">
              <Activity size={18} /> A PLATAFORMA DEFINITIVA
            </h4>
            <h1 className="hero-title">
              O Melhor CRM para<br />
              <span>Corretoras de Saúde</span>
            </h1>
            <p className="hero-text">
              Transforme a gestão de leads, otimize suas cotações e escale suas vendas com uma plataforma desenvolvida exclusivamente para o mercado de planos de saúde e seguros.
            </p>
            <div className="hero-buttons">
              <button className="landing-btn-primary large" onClick={() => navigate('/login')}>
                Começar Agora <ChevronRight size={20} />
              </button>
              <button className="landing-btn-secondary large">
                Ver Demonstração
              </button>
            </div>
          </div>
          <div className="hero-image-wrapper">
            <div className="hero-image-backdrop"></div>
            <img src="/seguros/assets/images/crm-kanban-hero.webp" alt="Interface do CRM" className="hero-image" />
          </div>
        </div>
      </section>

      {/* About Us (Welcome) */}
      <section className="landing-about" id="sobre">
        <div className="landing-container about-inner">
          <div className="about-image">
            <img src="/seguros/assets/images/gestao-equipe-hero.webp" alt="Gestão de Equipe" />
          </div>
          <div className="about-content">
            <h4 className="section-subtitle">BEM-VINDO AO CRM SAÚDE</h4>
            <h2 className="section-title">Especialistas em Tecnologia para o Mercado de Saúde</h2>
            <p className="about-desc">
              Nós entendemos as dores da corretora moderna. Desde 2020, desenvolvemos soluções tecnológicas que eliminam o trabalho manual e aumentam a conversão de leads em clientes fiéis.
            </p>
            <ul className="about-list">
              <li><CheckCircle2 size={20} color="#2563eb" /> Aumento médio de 40% nas vendas no primeiro semestre.</li>
              <li><CheckCircle2 size={20} color="#2563eb" /> Cotações geradas em menos de 3 minutos.</li>
              <li><CheckCircle2 size={20} color="#2563eb" /> Integração total com WhatsApp e centralização do atendimento.</li>
            </ul>
            <button className="landing-btn-primary mt-4">Conheça nossa história</button>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section className="landing-features" id="recursos">
        <div className="landing-container">
          <div className="section-header center">
            <h4 className="section-subtitle">NOSSOS RECURSOS</h4>
            <h2 className="section-title">Tudo que sua operação exige</h2>
            <p>Deixe as planilhas para trás e assuma o controle total do seu funil de vendas.</p>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feat-icon"><Layers size={32} /></div>
              <h3>Pipeline e Kanban</h3>
              <p>Gerencie seus leads visualmente. Mova as oportunidades pelas etapas do funil com arrastar e soltar.</p>
            </div>
            <div className="feature-card">
              <div className="feat-icon"><Heart size={32} /></div>
              <h3>Simulador Integrado</h3>
              <p>Faça cotações de dezenas de operadoras em poucos cliques e envie PDFs direto no WhatsApp do cliente.</p>
            </div>
            <div className="feature-card">
              <div className="feat-icon"><TrendingUp size={32} /></div>
              <h3>Dashboards em Tempo Real</h3>
              <p>Métricas de conversão, metas da equipe e relatórios de comissionamento atualizados ao vivo.</p>
            </div>
            <div className="feature-card">
              <div className="feat-icon"><MessageSquare size={32} /></div>
              <h3>Atendimento Omnichannel</h3>
              <p>WhatsApp, E-mail e Chatbot centralizados no mesmo painel para você não perder o histórico.</p>
            </div>
            <div className="feature-card">
              <div className="feat-icon"><ShieldPlus size={32} /></div>
              <h3>Segurança e LGPD</h3>
              <p>Seus dados e dos seus clientes criptografados e adequados às mais rígidas normas de privacidade.</p>
            </div>
            <div className="feature-card">
              <div className="feat-icon"><Users size={32} /></div>
              <h3>Gestão de Corretores</h3>
              <p>Distribuição automática de leads (roleta) e controle de acessos hierárquicos para coordenadores.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats / Numbers */}
      <section className="landing-stats">
        <div className="landing-container stats-inner">
          <div className="stat-item">
            <h3>+5.000</h3>
            <p>Corretores Ativos</p>
          </div>
          <div className="stat-item">
            <h3>2 Milhões</h3>
            <p>Leads Gerenciados</p>
          </div>
          <div className="stat-item">
            <h3>R$ 300M</h3>
            <p>Em Prêmios Vendidos</p>
          </div>
          <div className="stat-item">
            <h3>99.9%</h3>
            <p>Uptime do Servidor</p>
          </div>
        </div>
      </section>

      {/* Integrations */}
      <section className="landing-integrations" id="integracoes">
        <div className="landing-container">
          <div className="integ-inner">
            <div className="integ-content">
              <h4 className="section-subtitle">ECOSSISTEMA COMPLETO</h4>
              <h2 className="section-title">Conectado com as melhores ferramentas</h2>
              <p>Integre seu CRM com Facebook Ads, Google Ads, Evolution API para WhatsApp e RD Station para centralizar toda a operação.</p>
              <button className="landing-btn-outline mt-4">Ver todas as integrações</button>
            </div>
            <div className="integ-image">
              <img src="/seguros/assets/images/integracoes-crm-saude.webp" alt="Integrações" />
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="landing-pricing" id="planos">
        <div className="landing-container">
          <div className="section-header center">
            <h4 className="section-subtitle">NOSSOS PLANOS</h4>
            <h2 className="section-title">Escolha o plano ideal</h2>
            <p>Preços transparentes e justos para corretoras de todos os tamanhos.</p>
          </div>
          <div className="pricing-grid">
            {planos.length === 0 ? (
              <p style={{ gridColumn: '1/-1', textAlign: 'center', color: '#94a3b8' }}>Nenhum plano disponível no momento.</p>
            ) : planos.map((p, i) => (
              <div key={p.id} className={`pricing-card${i === 1 ? ' featured' : ''}`}>
                {i === 1 && <div className="featured-badge">Mais Popular</div>}
                <h3>{p.nome}</h3>
                <div className="price">R$ {Number(p.valor).toLocaleString('pt-BR', { minimumFractionDigits: 0 })}<span>/{p.ciclo === 'anual' ? 'ano' : 'mês'}</span></div>
                {p.descricao && <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 8px' }}>{p.descricao}</p>}
                <ul className="pricing-list">
                  {recursosDe(p).map((rec, j) => <li key={j}><CheckCircle2 size={16} /> {rec}</li>)}
                </ul>
                <button onClick={() => navigate('/cadastro')} className={i === 1 ? 'landing-btn-primary w-full' : 'landing-btn-outline w-full'}>Assinar {p.nome}</button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="landing-cta" id="contato">
        <div className="landing-container cta-inner">
          <div className="cta-text">
            <h2>Pronto para revolucionar suas vendas?</h2>
            <p>Agende uma demonstração gratuita e veja o CRM Saúde em ação.</p>
          </div>
          <div className="cta-action">
            <button className="landing-btn-primary large" onClick={() => navigate('/login')}>Solicitar Acesso Agora</button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="landing-container footer-inner">
          <div className="footer-brand">
            <div className="landing-logo footer-logo">
              <Stethoscope size={36} color="#fff" strokeWidth={2.5} />
              <span>CRM Saúde</span>
            </div>
            <p>Elevando o padrão tecnológico de corretoras e operadoras de saúde em todo o Brasil. Tecnologia de ponta focada em resultados reais.</p>
          </div>
          <div className="footer-links">
            <h4>Navegação</h4>
            <a href="#home">Início</a>
            <a href="#sobre">Quem Somos</a>
            <a href="#recursos">Recursos</a>
            <a href="#integracoes">Integrações</a>
          </div>
          <div className="footer-links">
            <h4>Suporte e Legal</h4>
            <a href="#">Central de Ajuda</a>
            <a href="#">Fale Conosco</a>
            <a href="#">Termos de Uso</a>
            <a href="#">Política de Privacidade</a>
          </div>
          <div className="footer-contact">
            <h4>Contato Rápido</h4>
            <p>Av. Paulista, 1000 - Bela Vista<br/>São Paulo - SP</p>
            <p className="mt-2"><b>Tel:</b> 0800 123 4567</p>
            <p><b>E-mail:</b> contato@crmsaude.com</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2026 CRM Saúde. Desenvolvido para transformar o mercado de planos de saúde.</p>
        </div>
      </footer>
      {/* Widget do robô (injetado via useEffect abaixo) */}
    </div>
  );
}
