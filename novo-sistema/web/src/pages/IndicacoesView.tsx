import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Users, Gift, Search, Trash2, ArrowRight, Phone } from 'lucide-react';

const API = 'http://207.58.172.228:3001';
const ETAPA = (e: string) => ({ novo: 'Novo', negociacao: 'Negociação', documentos: 'Documentos', ganho: 'Fechado', perdido: 'Perdido' } as any)[e] || e;
const corEtapa = (e: string) => ({ novo: '#0ea5e9', negociacao: '#f59e0b', documentos: '#8b5cf6', ganho: '#22c55e', perdido: '#ef4444' } as any)[e] || '#64748b';

export default function IndicacoesView() {
  const navigate = useNavigate();
  const [indicacoes, setIndicacoes] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  let role = 'corretor';
  try { role = JSON.parse(localStorage.getItem('user') || '{}').role || 'corretor'; } catch { /* ignore */ }
  const isGestor = role === 'admin' || role === 'superadmin';

  const [recomp, setRecomp] = useState<any>({ recompensa: 0, ranking: [] });
  const carregar = () => {
    fetch(`${API}/indicacoes`).then(r => r.ok ? r.json() : []).then(d => Array.isArray(d) && setIndicacoes(d)).catch(() => {});
    if (isGestor) fetch(`${API}/indicacoes/recompensas`).then(r => r.ok ? r.json() : null).then(d => d && setRecomp(d)).catch(() => {});
  };
  useEffect(() => { carregar(); }, []);

  const excluir = async (id: string) => {
    if (!window.confirm('Excluir esta indicação?')) return;
    const r = await fetch(`${API}/leads/${id}`, { method: 'DELETE' });
    if (r.ok) setIndicacoes(prev => prev.filter(i => i.id !== id));
    else alert('Apenas admin/superadmin podem excluir.');
  };

  const fmt = (d: string) => d ? new Date(d).toLocaleDateString('pt-BR') : '';
  const filtradas = indicacoes.filter(i => {
    if (searchTerm && !(i.nome || '').toLowerCase().includes(searchTerm.toLowerCase()) && !(i.indicado_por || '').toLowerCase().includes(searchTerm.toLowerCase())) return false;
    if (filtroStatus !== 'todos' && i.etapa !== filtroStatus) return false;
    return true;
  });
  const total = indicacoes.length;
  const fechadas = indicacoes.filter(i => i.etapa === 'ganho').length;
  const conv = total ? Math.round((fechadas / total) * 100) : 0;

  return (
    <div className="tab-content active" style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '24px' }}>
        <h1 className="view-title"><BarChart3 className="lucide icon-lg" style={{ marginRight: '12px' }} />Indicações</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Clientes indicados por outros clientes (capturados pelo robô) e seu status.</p>
      </div>

      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '24px' }}>
        {[{ icon: <Users size={20} color="#3b82f6" />, v: total, l: 'Total de Indicações' },
          { icon: <Gift size={20} color="#10b981" />, v: `${conv}%`, l: 'Taxa de Conversão' },
          { icon: <BarChart3 size={20} color="#f59e0b" />, v: fechadas, l: 'Indicações Fechadas' }].map((s, i) => (
          <div key={i} style={{ flex: 1, minWidth: 200, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            {s.icon}<div><div style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{s.v}</div><div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>{s.l}</div></div>
          </div>
        ))}
      </div>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px 16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 12px', flex: 1, minWidth: 220 }}>
          <Search size={16} color="#94a3b8" />
          <input placeholder="Buscar cliente ou quem indicou..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%', fontSize: '13px', background: 'transparent' }} />
        </div>
        <select value={filtroStatus} onChange={e => setFiltroStatus(e.target.value)} style={{ padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', cursor: 'pointer' }}>
          <option value="todos">Todos os status</option>
          <option value="novo">Novo</option><option value="negociacao">Negociação</option><option value="ganho">Fechado</option><option value="perdido">Perdido</option>
        </select>
      </div>

      {isGestor && recomp.ranking.length > 0 && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>🏆 Ranking de quem indicou</h3>
            <span style={{ fontSize: 12, color: '#64748b' }}>Recompensa por venda fechada: <b>R$ {Number(recomp.recompensa || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</b> — defina no Workspace</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ background: '#f8fafc', textAlign: 'left', color: '#64748b' }}>{['#', 'Quem indicou', 'Indicações', 'Viraram venda', 'Ganhou'].map(h => <th key={h} style={{ padding: '10px 12px' }}>{h}</th>)}</tr></thead>
            <tbody>
              {recomp.ranking.slice(0, 10).map((r: any, i: number) => (
                <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: i < 3 ? '#f59e0b' : '#94a3b8' }}>{i + 1}º</td>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>{r.indicador}</td>
                  <td style={{ padding: '10px 12px' }}>{r.total}</td>
                  <td style={{ padding: '10px 12px', color: '#16a34a', fontWeight: 700 }}>{r.convertidas}</td>
                  <td style={{ padding: '10px 12px', fontWeight: 800, color: '#16a34a' }}>R$ {Number(r.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="config-card" style={{ padding: '0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              {['Data', 'Cliente Indicado', 'Contato', 'Indicado por', 'Status', 'Ações'].map(h => <th key={h} style={{ padding: '14px 20px', fontSize: '13px', color: '#64748b', textAlign: h === 'Ações' ? 'right' : 'left' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtradas.map(i => (
              <tr key={i.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '14px 20px', color: '#64748b', fontSize: '13px' }}>{fmt(i.createdAt)}</td>
                <td style={{ padding: '14px 20px', fontWeight: 700, color: '#0f172a' }}>{i.nome}</td>
                <td style={{ padding: '14px 20px', color: '#64748b', fontSize: '13px' }}>{i.whatsapp ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Phone size={12} />{i.whatsapp}</span> : '—'}</td>
                <td style={{ padding: '14px 20px', color: '#475569' }}>{i.indicado_por || '—'}</td>
                <td style={{ padding: '14px 20px' }}><span style={{ background: corEtapa(i.etapa) + '1a', color: corEtapa(i.etapa), padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 700 }}>{ETAPA(i.etapa)}</span></td>
                <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                  <button onClick={() => navigate(`/painel/crm/lead/${i.id}`)} style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', marginRight: '10px' }} title="Abrir lead"><ArrowRight size={18} /></button>
                  {isGestor && <button onClick={() => excluir(i.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }} title="Excluir"><Trash2 size={18} /></button>}
                </td>
              </tr>
            ))}
            {filtradas.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>Nenhuma indicação ainda. Elas aparecem aqui quando um cliente indica alguém no robô.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
