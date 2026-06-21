import React, { useEffect, useState, useRef } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { AlertTriangle, ClipboardList, Clock, BarChart2, Building2, Settings, Landmark, CreditCard, ShieldCheck, FlaskConical, LayoutDashboard, MessageCircle, FileText, Bell } from 'lucide-react';

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Notificações reais
  const API_NOTIF = 'http://207.58.172.228:3001';
  const [notifs, setNotifs] = useState<any[]>([]);
  const naoLidas = notifs.filter(n => !n.lida).length;
  useEffect(() => {
    const load = () => fetch(`${API_NOTIF}/notificacoes`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setNotifs(d)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);
  const marcarLidas = async () => {
    const pend = notifs.filter(n => !n.lida);
    await Promise.all(pend.map(n => fetch(`${API_NOTIF}/notificacoes/${n.id}/lida`, { method: 'PATCH' })));
    setNotifs(notifs.map(n => ({ ...n, lida: true })));
  };
  const tempoRel = (d: string) => {
    const diff = (Date.now() - new Date(d).getTime()) / 60000;
    if (diff < 1) return 'agora';
    if (diff < 60) return `há ${Math.floor(diff)} min`;
    if (diff < 1440) return `há ${Math.floor(diff / 60)}h`;
    return `há ${Math.floor(diff / 1440)}d`;
  };

  // Ponto de atendimento (Disponível / Pausa)
  const [ponto, setPonto] = useState('pausado');
  useEffect(() => { fetch(`${API_NOTIF}/atendimento/ponto`).then(r => r.ok ? r.json() : null).then(d => d && setPonto(d.status)).catch(() => {}); }, []);
  const togglePonto = async () => {
    const novo = ponto === 'disponivel' ? 'pausado' : 'disponivel';
    setPonto(novo);
    await fetch(`${API_NOTIF}/atendimento/ponto`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: novo }) }).catch(() => {});
  };

  // Usuário logado (cabeçalho)
  let usuario: any = {};
  try { usuario = JSON.parse(localStorage.getItem('user') || '{}'); } catch { /* ignore */ }
  const nomeUsuario = usuario.nome || 'Usuário';
  const ROLE_LABEL: Record<string, string> = { superadmin: 'Superadmin', admin: 'Administrador', corretor: 'Corretor' };
  const papelUsuario = ROLE_LABEL[usuario.role] || 'Corretor';
  const iniciais = nomeUsuario.split(' ').filter(Boolean).slice(0, 2).map((p: string) => p[0]).join('').toUpperCase() || 'U';

  useEffect(() => {
    document.body.classList.add('painel-admin');
    return () => document.body.classList.remove('painel-admin');
  }, []);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isActive = (path: string) => location.pathname.includes(path);

  return (
    <div className="app-container">
      <Sidebar />
      <div className="crm-app-wrap" id="crmAppWrap">
        {/* Header Superior Moderno */}
        <header style={{ 
          height: '70px', 
          backgroundColor: '#fff', 
          borderBottom: '1px solid #e2e8f0', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'flex-end', 
          padding: '0 24px',
          gap: '24px',
          boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
          zIndex: 50,
          position: 'relative'
        }}>
          {/* Ponto de atendimento */}
          <button onClick={togglePonto} title="Bater ponto (Disponível/Pausa)" style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            backgroundColor: ponto === 'disponivel' ? '#f0fdf4' : '#fffbeb',
            border: '1px solid ' + (ponto === 'disponivel' ? '#bbf7d0' : '#fde68a'),
            color: ponto === 'disponivel' ? '#16a34a' : '#b45309',
            padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '13px'
          }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: ponto === 'disponivel' ? '#16a34a' : '#f59e0b', display: 'inline-block' }} />
            {ponto === 'disponivel' ? 'Disponível' : 'Em pausa'}
          </button>

          {/* Suporte WhatsApp */}
          <button style={{
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px', 
            backgroundColor: '#f0fdf4', 
            border: '1px solid #bbf7d0', 
            color: '#16a34a', 
            padding: '8px 12px', 
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '13px'
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-phone"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            Suporte WhatsApp
          </button>

          {/* Notificações */}
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button 
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
            >
              <Bell size={22} />
              {naoLidas > 0 && (
                <span style={{ position: 'absolute', top: '0px', right: '0px', backgroundColor: '#ef4444', color: '#fff', fontSize: '10px', fontWeight: 'bold', borderRadius: '50%', minWidth: '16px', height: '16px', padding: '0 3px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #fff' }}>{naoLidas}</span>
              )}
            </button>

            {/* Dropdown de Notificações */}
            {isNotificationsOpen && (
              <div style={{ position: 'absolute', top: '100%', right: '0', marginTop: '12px', width: '320px', backgroundColor: '#fff', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0', overflow: 'hidden', zIndex: 100 }}>
                <div style={{ padding: '16px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>Notificações</h3>
                  {naoLidas > 0 && <span onClick={marcarLidas} style={{ fontSize: '12px', color: '#3b82f6', fontWeight: 600, cursor: 'pointer' }}>Marcar lidas</span>}
                </div>
                <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                  {notifs.length === 0 && (
                    <div style={{ padding: '32px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Nenhuma notificação.</div>
                  )}
                  {notifs.map(n => (
                    <div key={n.id} style={{ padding: '16px', borderBottom: '1px solid #f1f5f9', display: 'flex', gap: '12px', backgroundColor: n.lida ? '#fff' : '#eff6ff' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        backgroundColor: n.tipo === 'financeiro' ? '#dcfce7' : n.tipo === 'aviso' ? '#fef3c7' : '#dbeafe',
                        color: n.tipo === 'financeiro' ? '#059669' : n.tipo === 'aviso' ? '#d97706' : '#3b82f6' }}>
                        {n.tipo === 'financeiro' ? <FileText size={18} /> : n.tipo === 'aviso' ? <AlertTriangle size={18} /> : <Bell size={18} />}
                      </div>
                      <div>
                        <p style={{ margin: '0 0 2px 0', fontSize: '13px', color: '#1e293b', fontWeight: 600 }}>{n.titulo}</p>
                        <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#475569' }}>{n.mensagem}</p>
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>{tempoRel(n.created_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ padding: '12px', borderTop: '1px solid #e2e8f0', textAlign: 'center', backgroundColor: '#f8fafc' }}>
                  <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 500, cursor: 'pointer' }}>Ver todas as notificações</span>
                </div>
              </div>
            )}
          </div>

          {/* Impersonate Placeholder Removido */}

          {/* Perfil */}
          <div 
            onClick={() => navigate('/painel/perfil')}
            style={{ display: 'flex', alignItems: 'center', gap: '12px', borderLeft: '1px solid #e2e8f0', paddingLeft: '24px', cursor: 'pointer' }}
          >
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>{nomeUsuario}</div>
              <div style={{ fontSize: '12px', color: '#64748b' }}>{papelUsuario}</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--primary-color)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '16px' }}>
              {iniciais}
            </div>
          </div>
        </header>

        <div className="main" id="appMain" style={{ display: 'block', paddingTop: '0px' }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
