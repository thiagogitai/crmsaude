import React, { useEffect, useState } from 'react';
import { Users, Eye, Phone, Mail, MessageCircle, ClipboardList, Minus } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

const COLUNAS = [
  { id: 'prospect',   nome: 'Prospect',     cor: '#94a3b8' },
  { id: 'contato',    nome: 'Contato Feito', cor: '#0ea5e9' },
  { id: 'negociacao', nome: 'Negociação',   cor: '#f59e0b' },
  { id: 'trial',      nome: 'Trial',        cor: '#8b5cf6' },
  { id: 'ativo',      nome: 'Ativo',        cor: '#22c55e' },
  { id: 'cancelado',  nome: 'Cancelado',    cor: '#ef4444' },
];

// Quando o corretor ainda não tem etapa de funil, deriva do status
function etapaDe(c: any): string {
  if (c.funil) return c.funil;
  switch (c.status) {
    case 'pendente': return 'prospect';
    case 'trial': return 'trial';
    case 'ativo': return 'ativo';
    case 'inativo': case 'suspenso': return 'cancelado';
    default: return 'prospect';
  }
}

export default function KanbanCorretorasView() {
  const [corretores, setCorretores] = useState<any[]>([]);
  const [planos, setPlanos] = useState<Record<string, string>>({});
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const carregar = () => fetch(`${API}/corretores`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setCorretores(d)).catch(() => {});
  useEffect(() => {
    carregar();
    fetch(`${API}/planos-assinatura`).then(r => r.ok ? r.json() : []).then((d: any[]) => {
      if (Array.isArray(d)) { const m: Record<string, string> = {}; d.forEach(p => { m[p.id] = p.nome; }); setPlanos(m); }
    }).catch(() => {});
  }, []);

  const mover = async (id: string, funil: string) => {
    setCorretores(cs => cs.map(c => c.id === id ? { ...c, funil } : c));
    await fetch(`${API}/corretores/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ funil }) }).catch(() => {});
  };

  const teamCount = (c: any) => corretores.filter(x => x.admin_id === c.id).length;
  const fmtData = (d: any) => d ? new Date(d).toLocaleDateString('pt-BR') : '';
  const planoLabel = (c: any) => (c.plano_assinatura_id && planos[c.plano_assinatura_id]) ? planos[c.plano_assinatura_id] : (c.role === 'admin' ? 'CORRETORA' : 'CORRETOR');

  const AcaoBtn = ({ icon, bg, color, onClick, title }: any) => (
    <button onClick={(e) => { e.stopPropagation(); onClick(); }} title={title}
      style={{ width: 38, height: 38, borderRadius: '10px', border: 'none', background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>{icon}</button>
  );

  const Card = ({ c }: { c: any }) => {
    const num = (c.whatsapp || '').replace(/\D/g, '');
    return (
      <div draggable onDragStart={() => setArrastando(c.id)} onDragEnd={() => { setArrastando(null); setOver(null); }}
        style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '16px', marginBottom: '12px', cursor: 'grab', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', opacity: arrastando === c.id ? 0.5 : 1 }}>
        {/* topo: plano + data */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '.5px', textTransform: 'uppercase', color: c.role === 'admin' ? '#475569' : '#6366f1', background: c.role === 'admin' ? '#f1f5f9' : '#eef2ff', padding: '5px 12px', borderRadius: '8px' }}>{planoLabel(c)}</span>
          <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 600 }}>{fmtData(c.createdAt || c.trial_expira_em)}</span>
        </div>
        {/* equipe */}
        <div style={{ marginTop: '12px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#475569', background: '#f8fafc', border: '1px solid #eef2f7', padding: '5px 12px', borderRadius: '8px' }}>
            <Users size={14} />{c.role === 'admin' ? `${teamCount(c)} ${teamCount(c) === 1 ? 'corretor' : 'corretores'}` : 'Corretor'}
          </span>
        </div>
        <div style={{ borderTop: '1px solid #f1f5f9', margin: '14px 0' }} />
        {/* avatar + nome */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#475569', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, fontWeight: 700, fontSize: '15px' }}>
              {c.avatar ? <img src={c.avatar.startsWith('http') ? c.avatar : `${API}${c.avatar}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (c.nome || '?').trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}
            </div>
            <span style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.nome}</span>
          </div>
          <Minus size={18} color="#cbd5e1" />
        </div>
        {/* ações */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
          <AcaoBtn icon={<Eye size={17} />} bg="#dcfce7" color="#16a34a" title="Ver" onClick={() => alert(`${c.nome}\n${c.email || ''}\n${c.whatsapp || ''}`)} />
          <AcaoBtn icon={<MessageCircle size={17} />} bg="#dcfce7" color="#16a34a" title="WhatsApp" onClick={() => num && window.open(`https://wa.me/${num.startsWith('55') ? num : '55' + num}`, '_blank')} />
          <AcaoBtn icon={<Phone size={17} />} bg="#dcfce7" color="#16a34a" title="Ligar" onClick={() => num && (window.location.href = `tel:${num}`)} />
          <AcaoBtn icon={<Mail size={17} />} bg="#eef2ff" color="#6366f1" title="E-mail" onClick={() => c.email && (window.location.href = `mailto:${c.email}`)} />
          <AcaoBtn icon={<ClipboardList size={17} />} bg="#f1f5f9" color="#475569" title="Detalhes" onClick={() => window.location.assign('/seguros/painel/corretores')} />
        </div>
      </div>
    );
  };

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><Users className="lucide icon-lg" style={{ marginRight: '12px' }} />Funil de Corretores & Corretoras</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Arraste os cards entre as etapas para acompanhar o funil de vendas.</p>
      </div>

      <div style={{ display: 'flex', gap: '14px', overflowX: 'auto', paddingBottom: '16px' }}>
        {COLUNAS.map(col => {
          const itens = corretores.filter(c => etapaDe(c) === col.id);
          return (
            <div key={col.id}
              onDragOver={e => { e.preventDefault(); setOver(col.id); }}
              onDrop={() => { if (arrastando) mover(arrastando, col.id); setArrastando(null); setOver(null); }}
              style={{ minWidth: 260, width: 260, flexShrink: 0, background: over === col.id ? 'rgba(14,165,233,0.06)' : '#f8fafc', border: over === col.id ? '2px dashed var(--primary-color)' : '1px solid #e2e8f0', borderRadius: '14px', padding: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: col.cor }} />
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>{col.nome}</span>
                </div>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#fff', background: col.cor, borderRadius: '12px', padding: '1px 9px' }}>{itens.length}</span>
              </div>
              {itens.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12px', padding: '24px 8px', border: '1px dashed #e2e8f0', borderRadius: '10px' }}>Arraste aqui</div>
              ) : itens.map(c => <Card key={c.id} c={c} />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
