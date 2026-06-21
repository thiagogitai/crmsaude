import React, { useEffect, useState } from 'react';
import { Star, MessageSquare, TrendingUp, Award } from 'lucide-react';

const API = 'http://207.58.172.228:3001';
const Estrelas = ({ n }: { n: number }) => (
  <span style={{ whiteSpace: 'nowrap' }}>{[1, 2, 3, 4, 5].map(i => <Star key={i} size={15} fill={i <= n ? '#f59e0b' : 'none'} color={i <= n ? '#f59e0b' : '#cbd5e1'} style={{ verticalAlign: 'middle' }} />)}</span>
);

export default function PesquisasView() {
  const [data, setData] = useState<any>({ respostas: [], total: 0, media: 0, dist: [], ranking: [] });
  useEffect(() => { fetch(`${API}/pesquisas`).then(r => r.ok ? r.json() : null).then(d => d && setData(d)).catch(() => {}); }, []);
  const maxDist = Math.max(1, ...data.dist.map((d: any) => d.qtd));

  return (
    <div className="view-container" style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>
      <div className="view-header" style={{ marginBottom: '20px' }}>
        <h1 className="view-title"><Star className="lucide icon-lg" style={{ marginRight: '12px' }} />Pesquisas de Satisfação</h1>
        <p className="subtitle" style={{ marginTop: '8px' }}>Avaliações dos clientes após o atendimento (enviadas ao finalizar a conversa).</p>
      </div>

      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div style={{ flex: 1, minWidth: 200, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <Award size={22} color="#f59e0b" /><div><div style={{ fontSize: 28, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{data.media.toFixed(1)} <span style={{ fontSize: 14, color: '#f59e0b' }}>★</span></div><div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Média geral</div></div>
        </div>
        <div style={{ flex: 1, minWidth: 200, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <MessageSquare size={22} color="#0ea5e9" /><div><div style={{ fontSize: 28, fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>{data.total}</div><div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Respostas</div></div>
        </div>
        <div style={{ flex: 2, minWidth: 260, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px 18px' }}>
          {[5, 4, 3, 2, 1].map(n => { const d = data.dist.find((x: any) => x.estrelas === n) || { qtd: 0 }; return (
            <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '3px 0' }}>
              <span style={{ fontSize: 12, color: '#64748b', width: 30 }}>{n}★</span>
              <div style={{ flex: 1, height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}><div style={{ width: `${(d.qtd / maxDist) * 100}%`, height: '100%', background: '#f59e0b' }} /></div>
              <span style={{ fontSize: 12, color: '#94a3b8', width: 24, textAlign: 'right' }}>{d.qtd}</span>
            </div>
          ); })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px' }}>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid #e2e8f0', fontWeight: 700, color: '#0f172a' }}>Avaliações</div>
          <div style={{ maxHeight: 460, overflowY: 'auto' }}>
            {data.respostas.length === 0 && <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8' }}>Nenhuma avaliação ainda.</div>}
            {data.respostas.map((p: any) => (
              <div key={p.id} style={{ padding: '14px 18px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, color: '#0f172a' }}>{p.cliente_nome || p.numero || 'Cliente'}</span>
                  <Estrelas n={p.estrelas || 0} />
                </div>
                {p.mensagem && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#475569' }}>"{p.mensagem}"</p>}
                <span style={{ fontSize: 11, color: '#94a3b8' }}>{p.respondido_em ? new Date(p.respondido_em).toLocaleString('pt-BR') : ''}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}><TrendingUp size={16} /> Ranking por corretor</h3>
          {data.ranking.length === 0 && <span style={{ color: '#94a3b8', fontSize: 13 }}>Sem dados.</span>}
          {data.ranking.map((r: any, i: number) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontSize: 13 }}><b style={{ color: i < 3 ? '#f59e0b' : '#94a3b8' }}>{i + 1}º</b> {r.corretor}</span>
              <span style={{ fontWeight: 700, color: '#f59e0b', fontSize: 13 }}>{r.media.toFixed(1)} ★ <span style={{ color: '#94a3b8', fontWeight: 400 }}>({r.total})</span></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
