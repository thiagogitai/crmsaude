import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Columns, ExternalLink, Plus, Phone, Mail, Search, Eye, EyeOff, MessageCircle, ClipboardList, FileText, Trash2 } from 'lucide-react';

export default function KanbanView() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState('corretor');
  const [esconderTelefone, setEsconderTelefone] = useState(false);
  
  // Estados dos Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroPeriodo, setFiltroPeriodo] = useState('todos');
  const [filtroCorretor, setFiltroCorretor] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');

  // Etapas do Kanban
  const etapas = [
    { id: 'novo', titulo: 'Novos Leads', cor: '#3b82f6' },
    { id: 'negociacao', titulo: 'Em Negociação', cor: '#f59e0b' },
    { id: 'documentos', titulo: 'Documentação', cor: '#8b5cf6' },
    { id: 'ganho', titulo: 'Ganho (Venda)', cor: '#10b981' },
    { id: 'perdido', titulo: 'Perdido', cor: '#ef4444' }
  ];

  const fetchLeads = () => {
    fetch('http://207.58.172.228:3001/leads')
      .then(res => res.json())
      .then(data => {
        setLeads(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Erro ao buscar leads:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchLeads();
    
    // Configurações de privacidade
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}');
      if (u && u.role) setUserRole(u.role);
    } catch {}
    
    fetch('http://207.58.172.228:3001/config/visual', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    .then(r => r.json())
    .then(d => {
      if (d && d.esconder_telefone) setEsconderTelefone(true);
    })
    .catch(() => {});
  }, []);

  const maskPhone = (phone: string) => {
    if (!phone) return '';
    if (userRole === 'corretor' && esconderTelefone) {
      if (phone.length >= 8) {
        return phone.substring(0, 4) + '****' + phone.substring(phone.length - 4);
      }
      return '****';
    }
    return phone;
  };

  const togglePrivacidade = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (userRole !== 'admin' && userRole !== 'superadmin') return;
    const novoStatus = !esconderTelefone;
    setEsconderTelefone(novoStatus);
    try {
      const res = await fetch(`http://207.58.172.228:3001/config/visual`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const dataAtual = await res.json();
      
      await fetch(`http://207.58.172.228:3001/config/visual`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ ...dataAtual, esconder_telefone: novoStatus })
      });
    } catch(err) {
      console.error('Erro ao salvar privacidade', err);
    }
  };

  const moverLead = (id: string, novaEtapa: string) => {
    setLeads(prev => prev.map(l => l.id === id ? { ...l, etapa: novaEtapa } : l));
    fetch(`http://207.58.172.228:3001/leads/${id}/etapa`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ etapa: novaEtapa })
    }).catch(err => console.error('Erro ao mover lead:', err));
  };

  const isGestor = userRole === 'admin' || userRole === 'superadmin';
  const apagarLead = async (id: string, nome: string) => {
    if (!window.confirm(`Apagar o lead "${nome}"? Esta ação não pode ser desfeita.`)) return;
    const r = await fetch(`http://207.58.172.228:3001/leads/${id}`, { method: 'DELETE' });
    if (r.ok) setLeads(prev => prev.filter(l => l.id !== id));
    else alert('Falha ao apagar (apenas admin/superadmin podem).');
  };

  const handleDragStart = (e: React.DragEvent, id: string) => { e.dataTransfer.setData('leadId', id); };
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); };
  const handleDrop = (e: React.DragEvent, etapaId: string) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('leadId');
    if (id) moverLead(id, etapaId);
  };

  if (loading) return <div style={{ padding: '24px' }}>Carregando CRM...</div>;

  return (
    <div className="tab-content active" style={{ padding: '24px', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h1 className="view-title">
              <Columns className="lucide icon-lg" style={{ marginRight: '12px' }} />
              CRM / Funil de Vendas
            </h1>
            <p className="subtitle" style={{ marginTop: '8px' }}>
              Arraste e solte os leads entre as colunas para acompanhar a negociação.
            </p>
          </div>
        </div>
        
        {/* Barra de Filtros Avançados */}
        <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          
          <div style={{ flex: '1', minWidth: '200px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Buscar Cliente</label>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 12px' }}>
              <Search size={16} color="#94a3b8" />
              <input 
                type="text" 
                placeholder="Nome, CPF ou Telefone..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '13px', backgroundColor: 'transparent' }}
              />
            </div>
          </div>

          <div style={{ flex: '1', minWidth: '150px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Período</label>
            <select value={filtroPeriodo} onChange={e => setFiltroPeriodo(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
              <option value="todos">Todo o período</option>
              <option value="hoje">Hoje</option>
              <option value="semana">Esta Semana</option>
              <option value="mes">Este Mês</option>
            </select>
          </div>

          <div style={{ flex: '1', minWidth: '150px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Corretor</label>
            <select value={filtroCorretor} onChange={e => setFiltroCorretor(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
              <option value="todos">Todos os Corretores</option>
              <option value="1">Roberto Nunes</option>
              <option value="2">Ana Costa</option>
              <option value="3">João Silva</option>
            </select>
          </div>

          <div style={{ flex: '1', minWidth: '120px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '6px' }}>Estado (UF)</label>
            <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
              <option value="todos">Todos</option>
              {Array.from(new Set(leads.map(l => l.estado).filter(Boolean))).sort().map(uf => <option key={uf as string} value={uf as string}>{uf as string}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '16px', flex: 1, overflowX: 'auto', paddingBottom: '16px' }}>
        {etapas.map(etapa => {
          // Lógica de filtro avançado
          const leadsDaEtapa = leads.filter(l => {
            if (l.etapa !== etapa.id) return false;
            
            // Filtro Texto
            if (searchTerm) {
              const term = searchTerm.toLowerCase();
              const nome = l.nome?.toLowerCase() || '';
              const fone = l.whatsapp?.toLowerCase() || '';
              if (!nome.includes(term) && !fone.includes(term)) return false;
            }

            // Filtro Estado
            if (filtroEstado !== 'todos' && l.estado !== filtroEstado) return false;

            // Filtro Corretor
            if (filtroCorretor !== 'todos' && l.corretor_id !== filtroCorretor) return false;

            // Filtro Período (Simulação básica para os últimos 30 dias se 'mes', etc)
            if (filtroPeriodo !== 'todos') {
              const dataLead = new Date(l.createdAt);
              const hoje = new Date();
              if (filtroPeriodo === 'hoje' && dataLead.toDateString() !== hoje.toDateString()) return false;
              if (filtroPeriodo === 'mes' && dataLead.getMonth() !== hoje.getMonth()) return false;
            }

            return true;
          });
          
          return (
            <div 
              key={etapa.id}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, etapa.id)}
              style={{ 
                flex: '0 0 300px', 
                backgroundColor: '#f1f5f9', 
                borderRadius: '12px', 
                display: 'flex', 
                flexDirection: 'column',
                maxHeight: 'calc(100vh - 180px)',
                borderTop: `4px solid ${etapa.cor}`
              }}
            >
              {/* Header Coluna */}
              <div style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#334155' }}>{etapa.titulo}</h3>
                <span style={{ backgroundColor: '#fff', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: 600, color: '#64748b', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  {leadsDaEtapa.length}
                </span>
              </div>
              
              {/* Cards Container */}
              <div style={{ padding: '12px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {leadsDaEtapa.map(lead => {
                  const num = (lead.whatsapp || '').replace(/\D/g, '');
                  const Acao = ({ icon, bg, color, onClick, title }: any) => (
                    <button onClick={(e) => { e.stopPropagation(); onClick(); }} title={title}
                      style={{ width: 36, height: 36, borderRadius: '10px', border: 'none', background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>{icon}</button>
                  );
                  return (
                  <div
                    key={lead.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, lead.id)}
                    style={{ backgroundColor: '#fff', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', cursor: 'grab', border: '1px solid #e2e8f0', marginBottom: '12px' }}
                  >
                    {/* topo: etapa + data */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '.5px', textTransform: 'uppercase', color: etapa.cor, background: etapa.cor + '1a', padding: '5px 12px', borderRadius: '8px' }}>{etapa.titulo}</span>
                      <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600 }}>{lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('pt-BR') : ''}</span>
                    </div>
                    {lead.valor_estimado > 0 && (
                      <div style={{ marginTop: '10px' }}><span style={{ fontSize: '12px', fontWeight: 700, color: '#10b981', background: '#dcfce7', padding: '4px 10px', borderRadius: '8px' }}>R$ {lead.valor_estimado.toLocaleString('pt-BR')}</span></div>
                    )}
                    <div style={{ borderTop: '1px solid #f1f5f9', margin: '14px 0' }} />
                    {/* avatar + nome */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#475569', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 700, fontSize: '15px' }}>
                        {(lead.nome || '?').trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{lead.nome}</div>
                        {lead.whatsapp && <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px' }}><Phone size={11} />{esconderTelefone && !(userRole === 'admin' || userRole === 'superadmin') ? '•••••' : maskPhone(lead.whatsapp)}</div>}
                      </div>
                    </div>
                    {/* ações */}
                    <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                      <Acao icon={<Eye size={16} />} bg="#f1f5f9" color="#475569" title="Abrir cliente" onClick={() => navigate(`/painel/crm/lead/${lead.id}`)} />
                      <Acao icon={<MessageCircle size={16} />} bg="#dcfce7" color="#16a34a" title="WhatsApp (chat interno)" onClick={() => navigate(`/painel/chat?numero=${num}&nome=${encodeURIComponent(lead.nome || '')}&lead=${lead.id}`)} />
                      <Acao icon={<Phone size={16} />} bg="#dcfce7" color="#16a34a" title="Ligar" onClick={() => num && (window.location.href = `tel:${num}`)} />
                      {lead.email && <Acao icon={<Mail size={16} />} bg="#eef2ff" color="#6366f1" title="E-mail" onClick={() => window.location.href = `mailto:${lead.email}`} />}
                      {lead.proposta_id && <Acao icon={<FileText size={16} />} bg="#e0f2fe" color="#0284c7" title="Ver proposta" onClick={() => window.open(`/seguros/proposta/${lead.proposta_id}`, '_blank')} />}
                      {isGestor && <Acao icon={<Trash2 size={16} />} bg="#fee2e2" color="#dc2626" title="Apagar lead" onClick={() => apagarLead(lead.id, lead.nome)} />}
                    </div>
                  </div>
                  );
                })}
              </div>
              
              {/* Botão Adicionar (Opcional, futuro) */}
              <div style={{ padding: '12px', borderTop: '1px solid #e2e8f0' }}>
                <button style={{ width: '100%', padding: '8px', background: 'none', border: '1px dashed #cbd5e1', borderRadius: '6px', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '13px', fontWeight: 500 }}>
                  <Plus size={16} /> Adicionar Rápido
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
