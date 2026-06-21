import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Search, Phone, Mail, MapPin, MessageCircle, ArrowRight } from 'lucide-react';

const API = 'http://207.58.172.228:3001';
const ETAPA = (e: string) => ({ novo: 'Novo', negociacao: 'Negociação', documentos: 'Documentos', ganho: 'Cliente', perdido: 'Perdido' } as any)[e] || e;
const cor = (e: string) => ({ novo: '#0ea5e9', negociacao: '#f59e0b', documentos: '#8b5cf6', ganho: '#22c55e', perdido: '#ef4444' } as any)[e] || '#64748b';

export default function ClientesView() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState<any[]>([]);
  const [busca, setBusca] = useState('');
  const [fEtapa, setFEtapa] = useState('');
  const [fEstado, setFEstado] = useState('');

  useEffect(() => { fetch(`${API}/leads`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setLeads(d)).catch(() => {}); }, []);

  const estados = useMemo(() => Array.from(new Set(leads.map(l => l.estado).filter(Boolean))).sort(), [leads]);
  const filtrados = leads.filter(l => {
    if (busca) { const q = busca.toLowerCase(); if (!((l.nome || '').toLowerCase().includes(q) || (l.whatsapp || '').includes(q) || (l.email || '').toLowerCase().includes(q))) return false; }
    if (fEtapa && l.etapa !== fEtapa) return false;
    if (fEstado && l.estado !== fEstado) return false;
    return true;
  });
  const num = (w: string) => (w || '').replace(/\D/g, '');

  return (
    <div className="view-container" style={{ padding: '24px' }}>
      <div className="view-header" style={{ marginBottom: '20px' }}>
        <h1 className="view-title"><Users className="lucide icon-lg" style={{ marginRight: '12px' }} />Clientes</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Todos os clientes e leads — {filtrados.length} de {leads.length}.</p>
      </div>

      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '8px 12px', flex: 1, minWidth: 240 }}>
          <Search size={16} color="#94a3b8" /><input placeholder="Buscar nome, telefone ou e-mail..." value={busca} onChange={e => setBusca(e.target.value)} style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '13px' }} />
        </div>
        <select value={fEtapa} onChange={e => setFEtapa(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
          <option value="">Todas as etapas</option><option value="novo">Novo</option><option value="negociacao">Negociação</option><option value="documentos">Documentos</option><option value="ganho">Cliente</option><option value="perdido">Perdido</option>
        </select>
        <select value={fEstado} onChange={e => setFEstado(e.target.value)} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
          <option value="">Todos os estados</option>{estados.map(uf => <option key={uf as string} value={uf as string}>{uf as string}</option>)}
        </select>
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead><tr style={{ background: '#f8fafc', textAlign: 'left', color: '#64748b' }}>
              {['Cliente', 'Contato', 'Cidade/UF', 'Etapa', 'Cadastro', 'Ações'].map(h => <th key={h} style={{ padding: '12px 16px', textAlign: h === 'Ações' ? 'right' : 'left' }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {filtrados.map(l => (
                <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#475569', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '13px', flexShrink: 0 }}>{(l.nome || '?').trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}</div>
                      <span style={{ fontWeight: 700, color: '#0f172a' }}>{l.nome}</span>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#64748b' }}>
                    {l.whatsapp && <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Phone size={12} />{l.whatsapp}</div>}
                    {l.email && <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}><Mail size={11} />{l.email}</div>}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#64748b' }}>{l.cidade || '—'}{l.estado ? ` · ${l.estado}` : ''}</td>
                  <td style={{ padding: '12px 16px' }}><span style={{ background: cor(l.etapa) + '1a', color: cor(l.etapa), padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 700 }}>{ETAPA(l.etapa)}</span></td>
                  <td style={{ padding: '12px 16px', color: '#94a3b8', fontSize: 12 }}>{l.createdAt ? new Date(l.createdAt).toLocaleDateString('pt-BR') : ''}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {l.whatsapp && <button onClick={() => window.open(`https://wa.me/${num(l.whatsapp).startsWith('55') ? num(l.whatsapp) : '55' + num(l.whatsapp)}`, '_blank')} style={{ background: 'none', border: 'none', color: '#16a34a', cursor: 'pointer', marginRight: 8 }} title="WhatsApp"><MessageCircle size={17} /></button>}
                    <button onClick={() => navigate(`/painel/crm/lead/${l.id}`)} style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer' }} title="Abrir ficha"><ArrowRight size={17} /></button>
                  </td>
                </tr>
              ))}
              {filtrados.length === 0 && <tr><td colSpan={6} style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>Nenhum cliente encontrado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
