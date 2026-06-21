import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LifeBuoy, AlertCircle, FileText, Search, MapPin, ArrowRight } from 'lucide-react';

const API = 'http://207.58.172.228:3001';

export default function PendentesView() {
  const navigate = useNavigate();
  const [pend, setPend] = useState<any[]>([]);
  const [busca, setBusca] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');

  useEffect(() => {
    fetch(`${API}/pendencias`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setPend(d)).catch(() => {});
  }, []);

  const estados = useMemo(() => Array.from(new Set(pend.map(p => p.estado).filter(Boolean))).sort(), [pend]);
  const cidades = useMemo(() => Array.from(new Set(pend.map(p => p.cidade).filter(Boolean))).sort(), [pend]);

  const filtradas = pend.filter(p => {
    if (busca && !(p.cliente || '').toLowerCase().includes(busca.toLowerCase())) return false;
    if (estado && p.estado !== estado) return false;
    if (cidade && (p.cidade || '') !== cidade) return false;
    return true;
  });
  const dias = (d: string) => d ? Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000)) : 0;
  const clientesUnicos = new Set(filtradas.map(p => p.lead_id)).size;

  const inp: React.CSSProperties = { padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', background: '#f8fafc' };

  return (
    <div className="tab-content active" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><LifeBuoy className="lucide icon-lg" style={{ marginRight: '12px' }} />Documentos Pendentes</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Documentos obrigatórios que faltam dos clientes. Clique para abrir a ficha e anexar.</p>
      </div>

      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '24px' }}>
        {[{ icon: <AlertCircle size={20} color="#ef4444" />, v: filtradas.length, l: 'Documentos pendentes' },
          { icon: <FileText size={20} color="#f59e0b" />, v: clientesUnicos, l: 'Clientes com pendência' },
          { icon: <MapPin size={20} color="#6366f1" />, v: estados.length, l: 'Estados' }].map((s, i) => (
          <div key={i} style={{ flex: 1, minWidth: 200, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            {s.icon}<div><div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{s.v}</div><div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{s.l}</div></div>
          </div>
        ))}
      </div>

      {/* Filtros: busca + cidade + estado */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px 16px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 12px', flex: 1, minWidth: 200 }}>
          <Search size={16} color="#94a3b8" />
          <input placeholder="Buscar cliente..." value={busca} onChange={e => setBusca(e.target.value)} style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '13px', background: 'transparent' }} />
        </div>
        <select value={estado} onChange={e => setEstado(e.target.value)} style={inp}>
          <option value="">Todos os estados</option>
          {estados.map(uf => <option key={uf} value={uf}>{uf}</option>)}
        </select>
        <select value={cidade} onChange={e => setCidade(e.target.value)} style={inp}>
          <option value="">Todas as cidades</option>
          {cidades.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              {['Cliente', 'Documento faltante', 'Cidade', 'Estado', 'Dias parado', 'Ação'].map(h => <th key={h} style={{ padding: '14px 20px', fontSize: '13px', color: '#64748b', textAlign: h === 'Ação' ? 'right' : 'left' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtradas.map((p, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '14px 20px', fontWeight: 700, color: '#0f172a' }}>{p.cliente}</td>
                <td style={{ padding: '14px 20px', color: '#ef4444', fontWeight: 600 }}><AlertCircle size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />{p.documento}</td>
                <td style={{ padding: '14px 20px', color: '#64748b' }}>{p.cidade || '—'}</td>
                <td style={{ padding: '14px 20px' }}>{p.estado ? <span style={{ background: '#eef2ff', color: '#3730a3', padding: '3px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}>{p.estado}</span> : '—'}</td>
                <td style={{ padding: '14px 20px', color: dias(p.createdAt) > 7 ? '#dc2626' : '#64748b' }}>{dias(p.createdAt)} dias</td>
                <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                  <button onClick={() => navigate(`/painel/crm/lead/${p.lead_id}`)} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>Anexar <ArrowRight size={13} /></button>
                </td>
              </tr>
            ))}
            {filtradas.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>Nenhuma pendência. (Cadastre documentos obrigatórios no Catálogo de Documentos.)</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
